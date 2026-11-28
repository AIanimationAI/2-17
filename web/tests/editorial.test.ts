import test from "node:test";
import assert from "node:assert/strict";
import { database, registerSources, one } from "../server/db.ts";
import { importFeeds, manualSource } from "../server/importer.ts";
import { app } from "../server/http.ts";
import type { AddressInfo } from "node:net";
test("import → queue → sourced draft → explicit review → public dossier → corrected revision → withdrawal", async (t) => {
  const db = database(":memory:");
  registerSources(db);
  const server = app(db, "test-password");
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(async () => {
    await new Promise<void>((ok) => server.close(() => ok()));
    db.close();
  });
  const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  let cookie = "";
  const api = async (path: string, b?: any, auth = true) =>
    fetch(origin + path, {
      method: b ? "POST" : "GET",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Cookie: auth ? cookie : "",
      },
      body: b ? JSON.stringify(b) : undefined,
    });
  assert.equal((await api("/api/admin/desk")).status, 401);
  const login = await api("/api/login", { password: "test-password" });
  cookie = login.headers.get("set-cookie")!.split(";")[0];
  assert.equal(
    (
      await fetch(origin + "/api/admin/import", {
        method: "POST",
        headers: { Cookie: cookie },
      })
    ).status,
    403,
  );
  const load = async () =>
    await (await api("/api/admin/import", { mode: "fixture" })).json();
  assert.deepEqual(
    (await load()).map((r: any) => r.added),
    [1, 1],
  );
  assert.deepEqual(
    (await load()).map((r: any) => r.duplicate),
    [1, 1],
  );
  const items = (await (await api("/api/admin/desk")).json()).items;
  const b = {
    title: "Audit file",
    court: "Loom District (fictional)",
    docket: "DEMO-06",
    topic: "Public records",
    stage: "Investigation",
    happened: "Two receipts were found.",
    evidence: "See training inventory.",
    unknowns: "The origin remains open.",
    demo: true,
  };
  let c = await (await api("/api/admin/case", b)).json();
  const change = async (data: any) =>
    api("/api/admin/case/" + c.id, { revision: c.revision, ...data });
  assert.equal((await change({ action: "review" })).status, 400);
  const event = {
    action: "event",
    date: "2026-11-24",
    title: "Receipt review",
    detail: "The inventory was checked.",
    stage: "Investigation",
  };
  c = await (await change(event)).json();
  assert.equal(
    (await change({ action: "publish", approved: true })).status,
    400,
  );
  c = await (
    await change({
      action: "attach",
      event_id: c.events[0].id,
      item_id: items[0].id,
    })
  ).json();
  c = await (
    await change({
      action: "attach",
      event_id: c.events[0].id,
      item_id: items[1].id,
    })
  ).json();
  const get = () => api("/api/case/" + c.id, undefined, false);
  assert.equal((await get()).status, 404);
  assert.equal((await (await api("/api/edition")).json()).cases.length, 0);
  assert.equal(
    (await api("/demo-records/loom-audit", undefined, false)).status,
    404,
  );
  assert.equal(
    (await change({ action: "publish", approved: true })).status,
    409,
  );
  c = await (await change({ action: "review" })).json();
  assert.equal((await change({ action: "publish" })).status, 409);
  c = await (await change({ action: "publish", approved: true })).json();
  assert.equal((await (await get()).json()).events[0].sources.length, 2);
  assert.equal(
    (await api("/demo-records/loom-audit", undefined, false)).status,
    200,
  );
  const matches = await (
    await api(
      "/api/admin/source/" + items.find((i: any) => i.docket === "DEMO-06").id,
    )
  ).json();
  assert.equal(matches.matches[0].id, c.id);
  c = await (
    await change({ ...b, action: "edit", title: "Corrected audit" })
  ).json();
  assert.equal((await (await get()).json()).title, "Audit file");
  assert.equal((await change({ action: "review", revision: 1 })).status, 409);
  c = await (await change({ action: "review" })).json();
  assert.equal(
    (await change({ action: "publish", approved: true })).status,
    400,
  );
  c = await (
    await change({
      action: "publish",
      approved: true,
      note: "Corrected the title.",
    })
  ).json();
  assert.equal((await (await get()).json()).corrections.length, 1);
  c = await (
    await change({ action: "withdraw", note: "Rechecking the inventory." })
  ).json();
  assert.equal((await get()).status, 404);
  assert.equal(
    (await api("/demo-records/loom-audit", undefined, false)).status,
    404,
  );
});
test("a failed feed does not stop another; manual URLs are validated and deduplicated", async () => {
  const db = database(":memory:");
  try {
    const results = await importFeeds(db, "fixture", async (f) =>
      f.id === "fbi"
        ? "broken"
        : "<rss><channel><item><title>Training</title><link>/demo-records/sample</link></item></channel></rss>",
    );
    assert.deepEqual(
      results.map((x) => x.ok),
      [false, true],
    );
    const b = {
      source_id: "courtlistener",
      url: "https://www.courtlistener.com/docket/1/",
      title: "Test input",
      published_at: "2026-01-01",
    };
    assert.equal(manualSource(db, b).added, 1);
    assert.equal(manualSource(db, b).added, 0);
    assert.throws(() =>
      manualSource(db, { ...b, url: "http://localhost/internal" }),
    );
    assert.equal(one(db, "SELECT count(*) AS n FROM source_items")?.n, 2);
  } finally {
    db.close();
  }
});
