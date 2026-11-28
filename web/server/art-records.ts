import { readFileSync } from "node:fs";
import { type DB, one, now, registerSources, transaction } from "./db.ts";
import { ingest, parseFeed } from "./importer.ts";
const read = (name: string) =>
  readFileSync(new URL("../fixtures/" + name, import.meta.url), "utf8");
export const artCaseId = "philbrick-newland-art-fraud";
export function importArtRecords(db: DB) {
  registerSources(db);
  const xml = read("art-records.xml");
  const result = ingest(db, "usao", xml);
  const urls = new Map(parseFeed(xml).map((e) => [e.key, e.url]));
  return transaction(db, () => {
    if (!one(db, "SELECT id FROM cases WHERE id=?", artCaseId)) {
      db.prepare(
        "INSERT INTO cases(id,title,demo,court,docket,topic,stage,happened,evidence,unknowns,updated_at) VALUES(?,?,0,?,?,?,?,?,?,?,?)",
      ).run(
        artCaseId,
        "The Philbrick and Newland art fraud",
        "Southern District of New York",
        "Editorial file ART-01",
        "Art & heritage",
        "Sentenced",
        "Two participants received separate prison sentences in an art-market fraud. This historical file covers proceedings from November 2021 through September 2023.",
        "Four dated SDNY announcements identify the participant, plea or sentence, and hearing date. Later statements also corroborate earlier milestones.",
        "These announcements do not establish either person’s current custody status or subsequent appellate history.",
        now(),
      );
      const sourceId = (release: string) => {
        // A live import may have stored the publisher URL as its GUID before this curated set arrived.
        const url = urls.get(release);
        if (!url) throw Error("Unrecognized press release " + release);
        const s = one(
          db,
          "SELECT id FROM source_items WHERE source_id=? AND url=?",
          "usao",
          url,
        );
        if (!s) throw Error("Missing SDNY reference " + release);
        return s.id;
      };
      for (const e of JSON.parse(read("art-events.json"))) {
        const eid = "sdny-event-" + e.release;
        db.prepare(
          "INSERT INTO case_events(id,case_id,date,title,detail,stage,person) VALUES(?,?,?,?,?,?,?)",
        ).run(eid, artCaseId, e.date, e.title, e.detail, e.stage, e.person);
        for (const release of [e.release, ...e.corroboratedBy]) {
          const sid = sourceId(release);
          db.prepare("INSERT INTO event_sources VALUES(?,?)").run(eid, sid);
          db.prepare("UPDATE source_items SET status='linked' WHERE id=?").run(
            sid,
          );
        }
      }
    }
    return {
      ...result,
      events: one(
        db,
        "SELECT COUNT(*) AS n FROM case_events WHERE case_id=?",
        artCaseId,
      )!.n,
    };
  });
}
