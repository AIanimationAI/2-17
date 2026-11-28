import {
  type DB,
  type Row,
  one,
  rows,
  check,
  transaction,
  now,
  uid,
  value,
  stages,
  topics,
} from "./db.ts";
export function workingCopy(db: DB, id: string) {
  const c = one(
    db,
    "SELECT id,title,demo,locale,court,docket,topic,stage,happened,evidence,unknowns,state,revision,updated_at,art,snapshot IS NOT NULL AS live FROM cases WHERE id=?",
    id,
  );
  check(c, "Dossier not found.", 404);
  c.events = rows(
    db,
    "SELECT * FROM case_events WHERE case_id=? ORDER BY date,id",
    id,
  ).map((e) => ({
    ...e,
    sources: rows(
      db,
      "SELECT i.id,i.url,i.title,i.published_at,s.publisher,s.demo FROM event_sources l JOIN source_items i ON i.id=l.item_id JOIN sources s ON s.id=i.source_id WHERE l.event_id=? ORDER BY i.imported_at,i.id",
      e.id,
    ),
  }));
  c.corrections = rows(
    db,
    "SELECT date,note,action FROM corrections WHERE case_id=? ORDER BY date DESC",
    id,
  );
  const latest = new Map<string, Row>();
  for (const e of c.events)
    if (e.person)
      latest.set(e.person.toLowerCase(), {
        person: e.person,
        stage: e.stage,
        date: e.date,
      });
  c.people = [...latest.values()];
  return c;
}
export function publicCase(db: DB, id: string): Row {
  const c = one(
    db,
    "SELECT snapshot FROM cases WHERE id=? AND snapshot IS NOT NULL",
    id,
  );
  check(c, "This dossier is unavailable.", 404);
  return JSON.parse(c.snapshot);
}
export function publicCases(db: DB): Row[] {
  return rows(
    db,
    "SELECT snapshot FROM cases WHERE snapshot IS NOT NULL ORDER BY json_extract(snapshot,'$.updated_at') DESC,id",
  ).map((r) => JSON.parse(r.snapshot));
}
export function source(db: DB, id: string) {
  const item = one(
    db,
    "SELECT i.*,s.publisher,s.demo FROM source_items i JOIN sources s ON s.id=i.source_id WHERE i.id=?",
    id,
  );
  check(item, "Source not found.", 404);
  return item;
}
export function suggestions(db: DB, item: Row) {
  if (!item.court || !item.docket) return [];
  return rows(
    db,
    "SELECT id,title FROM cases WHERE demo=? AND lower(trim(court))=lower(trim(?)) AND lower(trim(docket))=lower(trim(?))",
    item.demo,
    item.court,
    item.docket,
  );
}
function dateInput(v: unknown) {
  const s = value(v, "date", 10);
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
      !Number.isNaN(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
    "Choose a calendar date.",
  );
  return s;
}
function details(input: Row) {
  check(
    stages.includes(input.stage) && topics.includes(input.topic),
    "Choose a listed legal status and topic.",
  );
  return [
    value(input.title, "title", 160),
    value(input.court, "court or jurisdiction", 160),
    value(input.docket, "file reference", 100),
    input.topic,
    input.stage,
    value(input.happened, "summary"),
    value(input.evidence, "evidence statement"),
    value(input.unknowns, "statement of uncertainty"),
  ];
}
function identity(db: DB, id: string, b: Row, exclude = "") {
  const clean = (s: unknown) =>
    String(s || "")
      .trim()
      .replace(/\s+/g, " ");
  const person = clean(b.person),
    ref = clean(b.reference),
    date = dateInput(b.date);
  check(
    person.length <= 140 && ref.length <= 160,
    "Participant or event reference is too long.",
  );
  const match = one(
    db,
    "SELECT id FROM case_events WHERE case_id=? AND date=? AND stage=? AND person=? COLLATE NOCASE AND reference=? COLLATE NOCASE AND id<>?",
    id,
    date,
    b.stage,
    person,
    ref,
    exclude,
  );
  check(
    !match,
    "An event already matches this participant, date and status. Link the source to that event, or supply a distinct documented event reference.",
    409,
  );
  return { person, ref, date };
}
function addEvent(db: DB, id: string, b: Row, allowedDemo: number) {
  check(stages.includes(b.stage), "Choose an event status.");
  const event = uid();
  const { person, ref, date } = identity(db, id, b);
  db.prepare(
    "INSERT INTO case_events(id,case_id,date,title,detail,stage,person,reference) VALUES(?,?,?,?,?,?,?,?)",
  ).run(
    event,
    id,
    date,
    value(b.title, "event title", 160),
    value(b.detail, "event description"),
    b.stage,
    person,
    ref,
  );
  if (b.item_id) attach(db, event, id, b.item_id, allowedDemo);
  return event;
}
function attach(
  db: DB,
  event: string,
  id: string,
  itemId: string,
  demo: number,
) {
  check(
    one(db, "SELECT 1 FROM case_events WHERE id=? AND case_id=?", event, id),
    "Select an event in this dossier.",
  );
  check(
    source(db, itemId).demo === demo,
    "Demo and real sources must stay in separate dossiers.",
  );
  db.prepare("INSERT OR IGNORE INTO event_sources VALUES(?,?)").run(
    event,
    itemId,
  );
  db.prepare("UPDATE source_items SET status='linked' WHERE id=?").run(itemId);
}
export function createCase(db: DB, b: Row) {
  return transaction(db, () => {
    const item = b.item_id ? source(db, b.item_id) : null;
    const id = uid(),
      demo = item ? item.demo : Number(b.demo === true);
    db.prepare(
      "INSERT INTO cases(id,title,court,docket,topic,stage,happened,evidence,unknowns,demo,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    ).run(id, ...details(b), demo, now());
    if (b.event) addEvent(db, id, { ...b.event, item_id: b.item_id }, demo);
    return workingCopy(db, id);
  });
}
export function changeCase(db: DB, id: string, b: Row) {
  return transaction(db, () => {
    const c = workingCopy(db, id);
    check(
      b.revision === c.revision,
      "This dossier changed. Reload its latest revision.",
      409,
    );
    let next = "draft",
      snap: string | null | undefined;
    if (b.action === "edit") {
      db.prepare(
        "UPDATE cases SET title=?,court=?,docket=?,topic=?,stage=?,happened=?,evidence=?,unknowns=? WHERE id=?",
      ).run(...details(b), id);
    } else if (b.action === "edit_event") {
      check(stages.includes(b.stage), "Choose an event status.");
      const { person, ref, date } = identity(db, id, b, b.event_id);
      const result = db
        .prepare(
          "UPDATE case_events SET date=?,title=?,detail=?,stage=?,person=?,reference=? WHERE id=? AND case_id=?",
        )
        .run(
          date,
          value(b.title, "event title", 160),
          value(b.detail, "event description"),
          b.stage,
          person,
          ref,
          b.event_id,
          id,
        );
      check(result.changes, "Event not found.", 404);
    } else if (b.action === "remove_event") {
      const event = c.events.find((e: Row) => e.id === b.event_id);
      check(event, "Event not found.", 404);
      db.prepare("DELETE FROM event_sources WHERE event_id=?").run(event.id);
      db.prepare("DELETE FROM case_events WHERE id=?").run(event.id);
      for (const s of event.sources) requeueIfUnlinked(db, s.id);
    } else if (b.action === "detach") {
      check(
        one(
          db,
          "SELECT 1 FROM case_events WHERE id=? AND case_id=?",
          b.event_id,
          id,
        ),
        "Event not found.",
        404,
      );
      const result = db
        .prepare("DELETE FROM event_sources WHERE event_id=? AND item_id=?")
        .run(b.event_id, b.item_id);
      check(result.changes, "Source link not found.", 404);
      requeueIfUnlinked(db, b.item_id);
    } else if (b.action === "event") addEvent(db, id, b, c.demo);
    else if (b.action === "attach")
      attach(db, b.event_id, id, b.item_id, c.demo);
    else if (b.action === "review" || b.action === "publish") {
      check(
        c.events.length && c.events.every((e: Row) => e.sources.length),
        "Every timeline event needs a source before review or publication.",
      );
      if (b.action === "review") {
        check(c.state === "draft", "Only a draft can enter review.", 409);
        next = "in_review";
      } else {
        check(
          c.state === "in_review" && b.approved === true,
          "Manual review and explicit approval are required.",
          409,
        );
        if (
          c.live ||
          one(
            db,
            "SELECT 1 FROM corrections WHERE case_id=? AND action='withdrawal'",
            id,
          )
        ) {
          db.prepare("INSERT INTO corrections VALUES(?,?,?,?,?)").run(
            uid(),
            id,
            now(),
            value(b.note, "public change note", 600),
            "revision",
          );
        }
        const copy = workingCopy(db, id);
        copy.updated_at = now();
        copy.verified_at = copy.updated_at;
        if (b.brief_event) {
          check(
            !c.demo,
            "Only confirmed real events can enter the live brief.",
          );
          const event = c.events.find((e: Row) => e.id === b.brief_event);
          check(event, "Choose a sourced event from this dossier.");
          const today = new Date(now().slice(0, 10)),
            age = today.getTime() - Date.parse(event.date);
          check(
            age >= 0 && age < 7 * 86400000,
            "A weekly update must concern an event from the last seven days.",
          );
          today.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
          db.prepare("INSERT OR IGNORE INTO weekly_events VALUES(?,?,?,?)").run(
            event.id,
            id,
            today.toISOString().slice(0, 10),
            now(),
          );
        }
        for (const key of ["state", "revision", "live"]) delete copy[key];
        snap = JSON.stringify(copy);
        next = "published";
      }
    } else if (b.action === "withdraw") {
      check(c.live, "This dossier is already offline.", 409);
      db.prepare("INSERT INTO corrections VALUES(?,?,?,?,?)").run(
        uid(),
        id,
        now(),
        value(b.note, "withdrawal reason", 600),
        "withdrawal",
      );
      snap = null;
    } else check(false, "Unknown editorial action.");
    db.prepare(
      "UPDATE cases SET state=?,revision=revision+1,updated_at=? WHERE id=?",
    ).run(next, now(), id);
    if (snap !== undefined)
      db.prepare("UPDATE cases SET snapshot=? WHERE id=?").run(snap, id);
    return workingCopy(db, id);
  });
}
function requeueIfUnlinked(db: DB, item: string) {
  db.prepare(
    "UPDATE source_items SET status='queued' WHERE id=? AND NOT EXISTS(SELECT 1 FROM event_sources WHERE item_id=?)",
  ).run(item, item);
}
