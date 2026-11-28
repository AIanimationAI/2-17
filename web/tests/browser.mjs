import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { chromium } from "playwright-core";
const candidates = [
  process.env.CHROME_PATH,
  process.env.PROGRAMFILES &&
    join(process.env.PROGRAMFILES, "Google/Chrome/Application/chrome.exe"),
  process.env["ProgramFiles(x86)"] &&
    join(
      process.env["ProgramFiles(x86)"],
      "Microsoft/Edge/Application/msedge.exe",
    ),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
];
const executablePath = candidates.find((p) => p && existsSync(p));
assert.ok(
  executablePath,
  "Set CHROME_PATH to a local Chrome, Edge or Chromium executable.",
);
const directory = await mkdtemp(join(tmpdir(), "night-reader-test-"));
const password = randomBytes(18).toString("hex");
const { app } = await import("../server/http.ts");
const { database } = await import("../server/db.ts");
const { seed } = await import("../server/seed.ts");
const db = database(join(directory, "test.sqlite"));
seed(db);
const server = app(db, password);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath, headless: true });
  const ctx = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: "reduce",
    }),
    page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(9000);
  const goto = async (p) => {
    await page.goto(origin + p);
    await page.locator("#main h1").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const checkWidth = async () =>
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "Page overflows horizontally: " + page.url(),
    );
  const snapshot = async (name) => {
    if (process.env.NR_SCREENSHOTS) {
      await page
        .locator(".archive-cover,.library-row img")
        .evaluateAll(async (imgs) => {
          await Promise.all(
            imgs.map((i) => {
              i.loading = "eager";
              return i.decode();
            }),
          );
        });
      await mkdir(process.env.NR_SCREENSHOTS, { recursive: true });
      await page.screenshot({
        path: resolve(process.env.NR_SCREENSHOTS, name + ".png"),
      });
    }
  };
  await goto("/");
  assert.equal(await page.locator(".evidence-board .action-print").count(), 4);
  assert.equal(await page.locator(".archive-card,.lead-case,.home-brief,.shelf-caption").count(), 0);
  assert.equal(await page.getByRole("searchbox").count(), 0);
  await checkWidth();
  await snapshot("desktop");
  const listenerContext = await browser.newContext({ viewport:{ width:390, height:844 }, isMobile:true, hasTouch:true });
  try {
    const profile = await listenerContext.newPage();
    await profile.goto(origin);
    const pin = profile.getByRole("link", {name:"My profile", exact:true});
    await pin.tap();
    await profile.getByRole("heading", {name:"My profile"}).waitFor();
    await profile.getByLabel("Display name").fill("Rue");
    await profile.getByLabel("Default narrator").selectOption("low");
    await profile.getByLabel("Playback speed").selectOption("0.8");
    await profile.getByLabel("Dim the screen").uncheck();
    await profile.locator("#portrait-file").setInputFiles(resolve("public/art/press/woods.webp"));
    await profile.getByText("Photo ready.", {exact:false}).waitFor();
    await profile.getByRole("button",{name:"Save changes"}).tap();
    await profile.getByText("Profile saved on this device.").waitFor();
    await profile.reload();
    assert.equal(await profile.getByLabel("Display name").inputValue(), "Rue");
    assert.equal(await profile.getByLabel("Dim the screen").isChecked(), false);
    await profile.getByRole("link",{name:"Back to the board"}).tap();
    await profile.waitForFunction(()=>document.querySelector("#board-portrait")?.src.startsWith("data:image/"));
    await profile.getByRole("link",{name:"Play tonight’s episode"}).tap();
    await profile.waitForFunction(()=>document.querySelector("#room-audio")?.currentTime > 0);
    assert.equal(await profile.locator("#room-audio").evaluate(a=>a.playbackRate), 0.8);
    await profile.getByRole("link",{name:"Create a story",exact:true}).tap();
    await profile.locator("#night-voice").waitFor({state:"attached"});
    assert.equal(await profile.locator("#night-voice").inputValue(), "low");
    await profile.goto(origin+"/desk/profile");
    await profile.getByRole("button",{name:"Use original"}).tap();
    await profile.getByRole("button",{name:"Save changes"}).tap();
    await profile.goto(origin);
    await profile.waitForFunction(()=>document.querySelector("#board-portrait")?.src.endsWith("/art/profile-booth.webp"));
    console.log("PASS Fourth board photo, profile persistence, custom portrait, radio speed and studio narrator.");
  } finally {
    await listenerContext.close();
  }
  await page.evaluate(() => {
    localStorage.setItem("nr.v1.archive-look", JSON.stringify("graphite"));
    localStorage.setItem("nr.v1.reader-font", JSON.stringify("serif"));
  });
  await goto("/");
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    "rgb(25, 38, 38)",
  );
  assert.match(
    await page.locator("h1").evaluate((el) => getComputedStyle(el).fontFamily),
    /^Inter/,
  );
  await page.getByRole("link", { name:"Archive", exact:true }).click();
  await page.getByRole("link", { name:"Fiction", exact:true }).click();
  await page.locator(".library-row a").first().click();
  await page.locator("#prose p").last().waitFor();
  assert.equal(await page.locator("#prose").getAttribute("data-font"), "inter");
  await page.getByLabel("Text settings").click();
  await page.getByRole("button", { name: "Increase text size" }).click();
  await page.getByRole("button", { name: "DM Sans", exact: true }).click();
  assert.equal(await page.locator("#prose").getAttribute("data-font"), "dm");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".text-settings").getAttribute("open"), null);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page
    .locator("#p-6")
    .evaluate((p) =>
      window.scrollTo(0, p.getBoundingClientRect().top + scrollY - 125),
    );
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("nr.v1.progress.blackwater")).index >= 5,
  );
  await page.getByRole("button", { name: "Mark place" }).click();
  const before = await page
    .locator("#p-6")
    .evaluate((p) => p.getBoundingClientRect().top);
  await page.reload();
  await page.waitForFunction(
    () => document.querySelector("#prose.size-2") && window.scrollY > 400,
  );
  const after = await page
    .locator("#p-6")
    .evaluate((p) => p.getBoundingClientRect().top);
  assert.ok(
    Math.abs(before - after) < 12,
    "Reading position differs by " + Math.abs(before - after) + " pixels.",
  );
  assert.equal(await page.locator("#prose").getAttribute("data-font"), "dm");
  assert.equal(
    await page
      .getByRole("button", { name: "Saved", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Go to mark" }).click();
  assert.ok(
    Math.abs(
      before -
        (await page
          .locator("#p-6")
          .evaluate((p) => p.getBoundingClientRect().top)),
    ) < 12,
  );
  console.log(
    "PASS Reader size, bookmark, named place and paragraph restoration after reload.",
  );
  await goto("/cases");
  await page.getByLabel("Case status").selectOption("On appeal");
  assert.equal(await page.locator(".case-row").count(), 1);
  await page
    .getByRole("combobox", { name: "Topic", exact: true })
    .selectOption("Financial crime");
  await page.getByRole("heading", { name: "No matching dossiers" }).waitFor();
  await page.getByRole("button", { name: "Clear filters" }).click();
  assert.equal(await page.locator(".case-row").count(), 5);
  await page.getByRole("link", { name: "The Blackwater Ledger" }).click();
  await page.getByText("Editorial illustration", {exact:true}).waitFor();
  assert.match(await page.locator(".file-jacket").innerText(), /DEMO \/ FICTIONAL/i);
  await page.getByRole("button", { name: "Follow case" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Following" }).waitFor();
  await goto("/saved");
  assert.equal(await page.locator(".case-row").count(), 2);
  assert.equal(await page.locator(".story-card").count(), 1);
  await goto("/brief");
  assert.equal(
    await page.getByRole("link", { name: "Open dossier" }).count(),
    3,
  );
  await page.getByRole("link", { name: "Open dossier" }).first().click();
  await page.getByRole("heading", { name: "Timeline" }).waitFor();
  console.log(
    "PASS Dossier filters, empty state, saved list, follows, weekly issue and evidence links.",
  );
  await goto("/archive");
  assert.equal(await page.locator(".archive-folders a").count(), 3);
  await page.getByRole("searchbox").focus();
  await page
    .getByRole("button", { name: "Public records", exact: true })
    .click();
  assert.equal(await page.locator(".archive-match").count(), 1);
  await page.reload();
  assert.equal(await page.getByRole("searchbox").inputValue(), "Public records");
  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByRole("searchbox").fill("ABC no matching titles");
  await page.getByRole("heading", { name: "No matching titles" }).waitFor();
  await goto("/fiction");
  await page.getByRole("button", { name: "Folklore", exact: true }).click();
  assert.equal(await page.locator(".library-row").count(), 1);
  assert.equal(
    await page
      .locator("#library-rows")
      .evaluate((el) => el.getAnimations().length),
    0,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator('[data-shelf="All"]').evaluate((el) => {
    el.click();
    if (!document.querySelector("#library-rows").getAnimations().length)
      throw Error("Missing shelf transition.");
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(
    () => document.querySelector("#library-rows").getAnimations().length === 0,
  );
  console.log("PASS Filter motion and live reduced-motion preference.");
  await snapshot("fiction-library");
  await page.setViewportSize({ width: 390, height: 844 });
  await goto("/");
  await checkWidth();
  await snapshot("mobile");
  for (const p of [
    "/archive",
    "/fiction",
    "/cases",
    "/brief",
    "/saved",
    "/case/blackwater-ledger",
    "/story/platform",
    "/collection",
    "/workbook",
    "/admin",
  ]) {
    await goto(p);
    await checkWidth();
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await goto("/");
  await checkWidth();
  await goto("/story/blackwater");
  await checkWidth();
  await goto("/brief");
  await page.getByRole("link", {name: "See the sample"}).click();
  assert.ok(page.url().endsWith("/workbook?via=brief"));
  const sample = page.getByRole("link", {name: "Download free sample"});
  assert.equal(await sample.getAttribute("download"), "217-case-file-sample.pdf");
  const sampleResponse = await ctx.request.get(await sample.getAttribute("href").then(href => origin + href));
  assert.equal(sampleResponse.headers()["content-type"], "application/pdf");
  assert.ok((await sampleResponse.body()).subarray(0, 5).equals(Buffer.from("%PDF-")));
  assert.equal((await ctx.request.get(origin+"/217-The-Case-File-Workbook.pdf")).status(),404);
  assert.equal((await ctx.request.get(origin+"/api/admin/desk")).status(),401);
  await checkWidth();
  await goto("/admin");
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByLabel("Editor password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Workbook interest · last 7 days").click();
  await page.locator(".workbook-report tr").filter({hasText:"brief"}).waitFor();
  assert.deepEqual(await page.locator(".workbook-report tr").filter({hasText:"brief"}).locator("td").allTextContents(),["brief","1","1"]);
  console.log("PASS Workbook preview, free PDF and private interest report.");
  await page.getByRole("button", { name: "Import fixture feeds" }).click();
  await page.getByText(/FBI — 0 new, 1 duplicates/).waitFor();
  await page
    .getByRole("link", { name: /Demo record · the loom-room audit/ })
    .click();
  await page
    .getByRole("link", { name: "Create a draft from this source" })
    .click();
  await page.getByLabel("Dossier title").fill("Loom Room Test");
  await page.getByLabel("What happened").fill("Two receipts were found.");
  await page
    .getByLabel("What confirms it")
    .fill("The training inventory lists both entries.");
  await page
    .getByLabel("What remains open")
    .fill("The origin of the second receipt is unknown.");
  await page.getByLabel("Event date").fill("2026-11-24");
  await page.getByLabel("Event title").fill("Receipts reviewed");
  await page
    .getByLabel("Event description")
    .fill("A fictional audit identified the duplicate.");
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await page.getByRole("heading", { name: "Loom Room Test" }).waitFor();
  const api = () =>
    page.evaluate(async () => await (await fetch("/api/edition")).json());
  assert.equal((await api()).cases.length, 5);
  await page.getByRole("button", { name: "Send for review" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await page.getByRole("link", { name: "Open published revision" }).waitFor();
  assert.equal((await api()).cases.length, 6);
  await page.getByText("Withdraw publication", { exact: true }).click();
  await page.getByLabel("Reason for withdrawal").fill("Training run complete.");
  await page.getByRole("button", { name: "Withdraw dossier" }).click();
  await page.getByText("Dossier withdrawn.", { exact: true }).waitFor();
  assert.equal((await api()).cases.length, 5);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign in" }).waitFor();
  console.log(
    "PASS Phone and desktop layouts; signed-in source → draft → review → publish → withdraw.",
  );
  await page.route("**/api/edition", (r) =>
    r.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"error":"Test outage"}',
    }),
  );
  await goto("/");
  await page.getByRole("link", {name:"Create a story"}).waitFor();
  await goto("/archive");
  await page.getByRole("link", { name: "Try again" }).waitFor();
  await page.unroute("**/api/edition");
  await page.getByRole("link", { name: "Try again" }).click();
  await page.getByRole("navigation", {name:"Archive sections"}).waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS Error recovery and clean browser console.");
  const profile = join(directory, "browser-profile");
  const persistent = () =>
    chromium.launchPersistentContext(profile, {
      executablePath,
      headless: true,
      viewport: { width: 390, height: 844 },
    });
  let profileContext = await persistent();
  try {
    let tab = await profileContext.newPage();
    await tab.goto(origin + "/story/platform");
    await tab.getByRole("button", { name: "Save", exact: true }).click();
    await tab.locator("#p-5").scrollIntoViewIfNeeded();
    await tab.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("nr.v1.progress.platform")).index > 0,
    );
    const previous = await tab.evaluate(() => scrollY);
    await profileContext.close();
    profileContext = await persistent();
    tab = await profileContext.newPage();
    await tab.goto(origin + "/story/platform");
    await tab.getByRole("button", { name: "Saved", exact: true }).waitFor();
    await tab.waitForFunction(() => scrollY > 20);
    assert.ok(Math.abs(previous - (await tab.evaluate(() => scrollY))) < 14);
    console.log(
      "PASS Bookmark and reading position after full browser restart.",
    );
  } finally {
    await profileContext.close();
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
  db.close();
  await rm(directory, { recursive: true, force: true });
}
