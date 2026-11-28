import { readFileSync } from "node:fs";
import {
  type DB,
  type Row,
  one,
  now,
  transaction,
  registerSources,
} from "./db.ts";
import { workingCopy } from "./editorial.ts";
import { ingest } from "./importer.ts";
import { importArtRecords } from "./art-records.ts";
const file = (name: string) =>
  readFileSync(new URL("../fixtures/" + name, import.meta.url), "utf8");
export function seed(db: DB) {
  transaction(db, () => {
    registerSources(db);
    if (one(db, "SELECT 1 FROM meta WHERE key='seed-v1'")) return;
    for (const s of JSON.parse(file("stories.json")))
      db.prepare(
        "INSERT INTO stories(id,title,label,genre,byline,deck,paragraphs,art) VALUES(?,?,?,?,?,?,?,?)",
      ).run(
        s.id,
        s.title,
        s.label,
        s.genre,
        s.byline,
        s.deck,
        JSON.stringify(s.paragraphs),
        s.art,
      );
    const cases: Row[] = JSON.parse(file("cases.json"));
    for (const c of cases) {
      db.prepare(
        "INSERT INTO cases(id,title,demo,court,docket,topic,stage,happened,evidence,unknowns,updated_at,state) VALUES(?,?,1,?,?,?,?,?,?,?,?,'published')",
      ).run(
        c.id,
        c.title,
        c.court,
        c.docket,
        c.topic,
        c.stage,
        c.happened,
        c.evidence,
        c.unknowns,
        c.date,
      );
      for (const [n, title, detail, date, stage] of [
        [
          1,
          c.earlyTitle,
          c.earlyDetail,
          "2026-11-06",
          c.id === "station-clock" || c.id === "tideline"
            ? "Verdict"
            : "Investigation",
        ],
        [2, c.latestTitle, c.latestDetail, c.date, c.stage],
      ] as const) {
        const id = c.id + "-" + n,
          url = "/demo-records/" + id;
        db.prepare(
          "INSERT INTO source_items(id,source_id,external_id,url,title,published_at,imported_at,status,court,docket,fixture_text) VALUES(?,'demo',?,?,?,?,?,'linked',?,?,?)",
        ).run(
          id,
          id,
          url,
          "Demo record · " + title,
          date,
          now(),
          c.court,
          c.docket,
          "A fictional training record written for this demonstration. " +
            detail,
        );
        db.prepare(
          "INSERT INTO case_events(id,case_id,date,title,detail,stage) VALUES(?,?,?,?,?,?)",
        ).run(id, c.id, date, title, detail, stage);
        db.prepare("INSERT INTO event_sources VALUES(?,?)").run(id, id);
      }
      const copy = workingCopy(db, c.id);
      for (const k of ["live", "revision", "state"]) delete copy[k];
      db.prepare("UPDATE cases SET snapshot=? WHERE id=?").run(
        JSON.stringify(copy),
        c.id,
      );
    }
    const entries = cases
      .slice(0, 3)
      .map((c) => ({
        case_id: c.id,
        headline: c.latestTitle,
        summary: c.brief,
        evidence: c.evidence,
        unknowns: c.unknowns,
        date: c.date,
        stage: c.stage,
      }));
    db.prepare("INSERT INTO issues(id,title,date,entries) VALUES(?,?,?,?)").run(
      "001",
      "The November Dispatch",
      "2026-11-26",
      JSON.stringify(entries),
    );
    db.prepare("INSERT INTO meta VALUES('seed-v1','1')").run();
  });
  // Install offline inbox examples only once, independently of later CLI imports.
  if (!one(db, "SELECT 1 FROM meta WHERE key='inbox-v1'")) {
    for (const id of ["fbi", "usao"]) ingest(db, id, file(id + ".xml"), true);
    db.prepare("INSERT OR IGNORE INTO meta VALUES('inbox-v1','1')").run();
  }
  transaction(db, () => {
    if (one(db, "SELECT 1 FROM meta WHERE key='217-brand-v1'")) return;
    db.prepare(
      "UPDATE sources SET publisher='2:17 fixture archive' WHERE id='demo'",
    ).run();
    db.prepare("UPDATE stories SET byline='2:17' WHERE byline=?").run(
      "Night" + " Reader",
    );
    db.prepare(
      "UPDATE cases SET snapshot=replace(snapshot,?,?) WHERE demo=1 AND snapshot IS NOT NULL",
    ).run("Night" + " Reader fixture archive", "2:17 fixture archive");
    db.prepare("INSERT INTO meta VALUES('217-brand-v1','1')").run();
  });
  if (!one(db, "SELECT 1 FROM meta WHERE key='art-draft-v1'")) {
    importArtRecords(db);
    db.prepare("INSERT OR IGNORE INTO meta VALUES('art-draft-v1','1')").run();
  }
}
