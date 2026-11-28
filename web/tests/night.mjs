import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { database } from "../server/db.ts";
import { seed } from "../server/seed.ts";
import { app } from "../server/http.ts";
const wd = await mkdtemp(join(tmpdir(), "217-night-"));
const db = database(join(wd, "test.sqlite"));
seed(db);
const srv = app(db, "private-test");
await new Promise((done) => srv.listen(0, "127.0.0.1", done));
const host = "http://127.0.0.1:" + srv.address().port;
const executablePath = [
  process.env.CHROME_PATH,
  join(process.env.PROGRAMFILES || "", "Google/Chrome/Application/chrome.exe"),
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((p) => p && existsSync(p));
let browser;
try {
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(10000);
  const goto = async (url) => {
    await page.goto(host + url);
    await page.locator("main h1").waitFor();
  };
  const hasVoice = process.platform === "win32";
  const model = (
    await (await ctx.request.get(host + "/api/night/abilities")).json()
  ).model;
  // Buy a simulated pack in this isolated test wallet. The first recording still uses its free trial.
  const headers={origin:host};
  const order=await (await ctx.request.post(host+"/api/studio/checkout",{headers,data:{minutes:30}})).json();
  const orderId=new URL(order.url,host).searchParams.get("order");
  await ctx.request.post(host+"/api/studio/order",{headers,data:{id:orderId,decision:"confirm"}});
  const make = async () => {
    await page.getByRole("button", { name: "Create & listen" }).click();
    await page.waitForURL("**/listen/*", { timeout: 240000 });
    if (hasVoice) {
      await page.waitForFunction(()=>document.querySelector("#night-audio")?.getAttribute("src") ||
        document.querySelector("#prepare-audio")?.textContent?.startsWith("Record for"),null,{timeout:100000});
      const paid=page.getByRole("button",{name:/^Record for/});
      if(await paid.isVisible())await paid.click();
      await page.waitForFunction(
        () => {
          const a = document.querySelector("audio");
          return a && !a.hidden && a.duration > 2;
        },
        null,
        { timeout: 100000 },
      );
      const seconds = await page.locator("audio").evaluate(async (a) => {
        await a.play();
        return a.duration;
      });
      assert.ok(seconds > 2);
      await page.waitForFunction(
        () => document.querySelector("audio").currentTime > 0.2,
      );
      assert.match(
        await page.locator("#download-audio").getAttribute("href"),
        /^blob:/,
      );
    }
  };
  await goto("/");
  await page
    .getByRole("link", { name: /Find a podcast/ })
    .first()
    .click();
  const topic = page.getByRole("searchbox", {name:"Who or what would you like to hear about?"});
  await topic.fill("сделай мне подкаст про Джеффри Даммера");
  const namedMatch = page.locator(".case-match").filter({hasText:"Jeffrey Dahmer"});
  assert.equal(await namedMatch.locator(".match-sources a").count(), 2);
  await namedMatch.getByRole("button", {name:"Create & listen"}).click();
  await page.waitForURL("**/listen/*");
  await page.getByRole("heading", {name:/Jeffrey Dahmer/}).waitFor();
  assert.equal(await page.locator(".night-sources a").count(), 2);
  if (hasVoice) {
    await page.locator("#toggle-tape").waitFor({timeout:90000});
    await page.waitForFunction(()=>document.querySelector("#night-audio").duration > 30);
  }
  await goto("/studio/podcast?q=" + encodeURIComponent("Джеффри Дамер"));
  assert.equal(await page.getByRole("link", {name:/Jeffrey Dahmer.*Listen/i}).count(), 1);
  await topic.fill("a podcast about Dan Cooper");
  await page.getByRole("button",{name:/Cooper.*Select options/i}).click();
  assert.equal(await page.getByLabel("Start from").inputValue(),"db-cooper");
  await topic.fill("Dahmer and UnknownMatchedNowhere");
  assert.equal(await page.locator(".case-match").count(), 0);
  await topic.fill("museum theft");
  await page.getByRole("button", {name:/ruby slippers theft.*Select/i}).click();
  assert.equal(await page.locator(".material-notes a").count(),2);
  await page.getByLabel("Episode focus").selectOption("sources");
  await make();
  assert.match(await page.locator(".night-class").innerText(), /REAL CASE/);
  assert.equal(await page.locator(".night-sources a").count(), 2);
  await page.getByText("Transcript", { exact: true }).click();
  assert.match(
    await page.locator(".night-transcript").innerText(),
    /Smithsonian/,
  );
  const ruby = page.url();
  if (hasVoice) {
    await page.locator("audio").evaluate((a) => {
      a.currentTime = 8;
      a.pause();
    });
    await page.waitForFunction(
      () =>
        Number(
          localStorage.getItem(
            "217.playhead." + location.pathname.split("/").pop(),
          ),
        ) >= 7,
    );
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector("audio")?.currentTime >= 7,
    );
    assert.equal(await page.getByRole("button",{name:"Dim screen"}).getAttribute("aria-pressed"), "true");
    await page.getByRole("button",{name:"Dim screen"}).click();
    await page.reload();
    assert.equal(await page.getByRole("button",{name:"Dim screen"}).getAttribute("aria-pressed"), "false");
    await page.getByRole("button",{name:"Play recording"}).click();
    await page.getByRole("button",{name:"Pause recording"}).click();
    await page.getByRole("button",{name:"Rewind 15 seconds"}).click();
    assert.ok(await page.locator("audio").evaluate(a=>a.currentTime < 1));
    await page.getByRole("slider",{name:"Playback position"}).focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(()=>document.querySelector("audio").currentTime>=1);
    await page.clock.install();
    await page.getByRole("radio", {name:"5 min",exact:true}).check();
    await page.getByRole("button",{name:"Play recording"}).click();
    await page.clock.fastForward(300050);
    assert.equal(await page.locator("audio").evaluate((a) => a.paused), true);
    assert.ok(await page.getByRole("radio",{name:"Off",exact:true}).isChecked());
    console.log(
      "PASS Source episode; playable WAV, stored seek position, five-minute sleep timer.",
    );
  }
  await goto("/studio/podcast?q=museum+theft");
  const replay = page.getByRole("link", {name:/ruby slippers.*Listen/i});
  assert.equal(new URL(await replay.getAttribute("href"),host).href,ruby);
  await topic.fill("unlisted-example-topic-433");
  await page.getByRole("button",{name:"Use my own text"}).click();
  assert.equal(await page.getByLabel("Start from").inputValue(),"paste");
  await page.getByLabel("Kind of story").selectOption("record");
  await page
    .getByLabel("Your story text")
    .fill("At dusk the old clock rang twice. I wrote down both times.");
  await make();
  await page.getByText("Transcript", { exact: true }).click();
  assert.match(
    await page.locator(".night-transcript").innerText(),
    /At dusk the old clock rang twice/,
  );
  assert.equal(
    (await page.locator(".night-class").innerText()).toUpperCase(),
    "PERSONAL ACCOUNT",
  );
  await goto("/studio/horror");
  const preferences = page.locator(".session-settings");
  assert.equal(await preferences.getAttribute("open"), null);
  await preferences.locator("summary").click();
  await page.getByLabel("Narrator").selectOption("low");
  assert.match(await preferences.locator("summary").innerText(), /David/);
  await preferences.locator("summary").click();
  if (model)
    await page
      .getByLabel("Your story idea")
      .fill(
        "A night porter finds a tiny railway station inside a brass clock. Tell the complete story of the passenger who waits there.",
      );
  else await page.getByRole("button", { name: "The last train" }).click();
  await make();
  const story = page.url();
  assert.equal(
    (await page.locator(".night-class").innerText()).toUpperCase(),
    "FICTION",
  );
  await page.getByText("Transcript", { exact: true }).click();
  const original = await page.locator(".night-transcript").innerText();
  assert.ok(original.length > 200);
  if (process.env.NIGHT_QA_AUDIO && hasVoice) {
    await page.getByText("Playback options", {exact:true}).click();
    const download = page.waitForEvent("download");
    await page.locator("#download-audio").click();
    await (await download).saveAs(resolve(process.env.NIGHT_QA_AUDIO));
  }
  await page
    .getByRole("link", { name: "Make a podcast from this story" })
    .click();
  assert.ok(
    (await page.getByLabel("Start from").inputValue()).startsWith("night:"),
  );
  await make();
  assert.notEqual(page.url(), story);
  await page.getByText("Transcript", { exact: true }).click();
  assert.notEqual(
    await page.locator(".night-transcript").innerText(),
    original,
  );
  console.log(
    "PASS Private horror creation and story-to-podcast recording; free-prompt model enabled: " +
      model,
  );
  await goto("/saved");
  assert.ok((await page.locator(".night-history").count()) >= 4);
  await page.goto(ruby);
  await page
    .getByRole("heading", { name: "The ruby slippers: two records" })
    .waitFor();
  await goto("/studio/podcast?source=case:blackwater-ledger");
  assert.equal(
    await page.getByLabel("Start from").inputValue(),
    "case:blackwater-ledger",
  );
  await make();
  assert.match(await page.locator(".night-class").innerText(), /DEMO/);
  const data = await (await ctx.request.get(host + "/api/edition")).json();
  assert.equal(data.cases.length, 5);
  const clean = await browser.newContext();
  const stranger = await clean.newPage();
  await stranger.goto(story);
  await stranger
    .getByRole("heading", { name: "Session unavailable" })
    .waitFor();
  await clean.close();
  await page.route("**/api/night/abilities", (r) =>
    r.fulfill({ json: { model: false, voice: hasVoice } }),
  );
  await goto("/studio/horror");
  await page.getByRole("button", { name: "The empty hotel" }).click();
  assert.equal(
    await page.getByLabel("Your story idea").getAttribute("readonly"),
    "",
  );
  await make();
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await goto("/");
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    assert.ok(fits);
    if (process.env.NR_SCREENSHOTS) {
      await mkdir(process.env.NR_SCREENSHOTS, { recursive: true });
      await page.screenshot({
        path: join(process.env.NR_SCREENSHOTS, "night-home-" + width + ".png"),
      });
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS Demo labeling, cross-browser privacy, guided offline fallback and responsive layouts.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => srv.close(resolve));
  db.close();
  await rm(wd, { recursive: true, force: true });
}
