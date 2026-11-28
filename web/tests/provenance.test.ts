import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database, one, rows, registerSources } from "../server/db.ts";
import { artCaseId, importArtRecords } from "../server/art-records.ts";
import { workingCopy, changeCase, publicCase } from "../server/editorial.ts";
import { app } from "../server/http.ts";
import type { AddressInfo } from "node:net";
test("four SDNY releases recounting earlier milestones retain four events, two participant histories and eight citations after restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "217stories-")),
    file = join(dir, "records.sqlite");
  let db = database(file);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  assert.deepEqual(importArtRecords(db), {
    added: 4,
    duplicate: 0,
    skipped: 0,
    events: 4,
  });
  db.close();
  db = database(file);
  assert.deepEqual(importArtRecords(db), {
    added: 0,
    duplicate: 4,
    skipped: 0,
    events: 4,
  });
  let c = workingCopy(db, artCaseId);
  assert.equal(c.state, "draft");
  assert.equal(c.events.length, 4);
  assert.deepEqual(
    c.people.map((p: any) => [p.person, p.stage, p.date]),
    [
      ["Inigo Philbrick", "Sentenced", "2022-05-23"],
      ["Robert Newland", "Sentenced", "2023-09-20"],
    ],
  );
  assert.deepEqual(
    c.events.map((e: any) => e.sources.length),
    [3, 3, 1, 1],
  );
  assert.throws(() => publicCase(db, artCaseId));
  const server = app(db, "test-only");
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  try {
    for (const prefix of ["/case/", "/api/case/"])
      assert.equal((await fetch(url + prefix + artCaseId)).status, 404);
  } finally {
    await new Promise<void>((done) => server.close(() => done()));
  }
  const mutate = (b: any) =>
    changeCase(db, c.id, { ...b, revision: c.revision });
  const event = c.events[0];
  assert.throws(
    () => mutate({ ...event, action: "event", item_id: event.sources[0].id }),
    /already matches/,
  );
  c = mutate({ action: "review" });
  assert.throws(
    () => mutate({ action: "publish", approved: true, brief_event: event.id }),
    /last seven days/,
  );
  c = mutate({ action: "publish", approved: true });
  const visible = publicCase(db, c.id);
  assert.equal(visible.events.length, 4);
  assert.ok(visible.verified_at);
  c = mutate({
    action: "edit_event",
    ...event,
    event_id: event.id,
    title: "Reviewed event wording",
  });
  assert.equal(publicCase(db, c.id).events[0].title, event.title);
  c = mutate({
    action: "detach",
    event_id: event.id,
    item_id: event.sources[1].id,
  });
  assert.equal(workingCopy(db, c.id).events[0].sources.length, 2);
  c = mutate({ action: "remove_event", event_id: event.id });
  assert.equal(c.events.length, 3);
  assert.equal(publicCase(db, c.id).events.length, 4);
});
test("weekly brief publishes only manually selected recent changes with primary links, once per event", async (t) => {
  const db = database(":memory:");
  registerSources(db);
  importArtRecords(db);
  let c = workingCopy(db, artCaseId);
  const mutate = (b: any) =>
    changeCase(db, c.id, { revision: c.revision, ...b });
  const today = new Date().toISOString().slice(0, 10);
  // Temporary test database only. The current date exercises issue eligibility, not the historical record.
  c = mutate({
    action: "event",
    date: today,
    stage: "Investigation",
    person: "Test participant",
    title: "Test update",
    detail: "Temporary test item.",
    item_id: c.events[0].sources[0].id,
  });
  const event = c.events.find((e: any) => e.person === "Test participant");
  c = mutate({ action: "review" });
  c = mutate({ action: "publish", approved: true, brief_event: event.id });
  c = mutate({
    action: "edit_event",
    ...event,
    event_id: event.id,
    title: "Corrected test wording",
  });
  c = mutate({ action: "review" });
  c = mutate({
    action: "publish",
    approved: true,
    note: "Clarified test wording.",
    brief_event: event.id,
  });
  assert.equal(one(db, "SELECT COUNT(*) n FROM weekly_events")!.n, 1);
  const server = app(db, "test-only");
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(async () => {
    await new Promise<void>((done) => server.close(() => done()));
    db.close();
  });
  const url =
    "http://127.0.0.1:" +
    (server.address() as AddressInfo).port +
    "/api/edition";
  const edition = await (await fetch(url)).json();
  assert.equal(edition.issue.entries.length, 1);
  assert.equal(edition.issue.entries[0].headline, "Corrected test wording");
  assert.equal(edition.issue.entries[0].source.url, event.sources[0].url);
  c = mutate({ action: "withdraw", note: "End test." });
  assert.equal((await (await fetch(url)).json()).issue, null);
});
