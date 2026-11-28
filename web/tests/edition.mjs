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
    locale:"ru-RU",
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(10000);
  await ctx.addInitScript(()=>{localStorage.setItem("217.interface","ru");localStorage.setItem("217.narration","ru");});
  const open=async(route)=>{await page.goto(host+route);await page.locator("main h1").waitFor();};
  const archive=process.env.NR_SCREENSHOTS;
  if(archive)await mkdir(archive,{recursive:true});
  const listened=[];
  page.on("request",req=>{if(["/api/night/speak","/api/studio/render"].some(path=>req.url().endsWith(path)))listened.push(req.postDataJSON().language);});
  await open("/?ui=ru");
  assert.equal(await page.locator("html").getAttribute("lang"),"en");
  assert.equal(await page.locator("[data-lang],#spoken-lang").count(),0);
  assert.ok(!page.url().includes("ui="));
  const otherPrint=page.locator(".print-podcast");
  const homePrint=page.locator(".print-story");
  await page.locator(".board-nail").first().waitFor();
  assert.equal(await page.locator(".board-nail").count(), 6);
  assert.equal(await page.locator("canvas.cord-layer").count(), 1);
  const resting=await otherPrint.evaluate(el=>getComputedStyle(el).transform);
  await homePrint.hover();
  assert.equal(await otherPrint.evaluate(el=>getComputedStyle(el).transform),resting);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.waitForFunction(rest=>getComputedStyle(document.querySelector(".print-podcast")).transform!==rest,resting);
  const stationaryWall = page.locator(".wall");
  const wallBox = await stationaryWall.boundingBox();
  await page.mouse.move(wallBox.x + 3, wallBox.y + 5);
  await page.waitForFunction(()=>document.querySelector(".print-story").style.getPropertyValue("--move") === "0.000deg");
  await page.evaluate(()=>document.fonts.ready);
  const crop = { x: Math.ceil(wallBox.x), y: Math.ceil(wallBox.y), width: 80, height: 80 };
  const beforeMove = await page.screenshot({clip: crop});
  await page.mouse.move(wallBox.x + 65, wallBox.y + 45);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  assert.deepEqual(await page.screenshot({clip: crop}), beforeMove, "Pointer travel must leave the wallpaper unchanged");
  const preview=page.getByRole("button",{name:"Play The Milwaukee investigation"});
  await page.getByRole("link",{name:"Play tonight’s episode"}).click();
  await page.waitForFunction(()=>document.querySelector("#room-audio").duration>120 && document.querySelector("#room-audio").currentTime>0.3);
  await page.getByRole("button",{name:"Pause The Milwaukee investigation"}).click();
  assert.ok(Number(await page.locator("#radio-position").inputValue()) > 0);
  await page.waitForFunction(()=>document.querySelector(".radio-unit").dataset.rolling==="false");
  const reel=page.locator(".radio-unit .reel-face").first();
  await reel.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.ready)));
  const frozen=await reel.evaluate(el=>getComputedStyle(el).transform);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  assert.equal(await reel.evaluate(el=>getComputedStyle(el).transform),frozen);
  await preview.click();
  await page.waitForFunction(pose=>getComputedStyle(document.querySelector(".radio-unit .reel-face")).transform!==pose,frozen);
  await page.getByRole("button",{name:"Pause The Milwaukee investigation"}).click();
  await page.emulateMedia({reducedMotion:"reduce"});
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:860});
    for(const [name,route] of [["home","/"],["case","/case/blackwater-ledger"],["studio","/studio/horror"]]){
      await open(route);
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+" overflow at "+width);
      assert.equal(await page.locator("img").evaluateAll(imgs=>imgs.filter(i=>i.getAttribute("src")&&i.getBoundingClientRect().width&&!i.naturalWidth).length),0);
      if(archive)await page.screenshot({path:join(archive,"edition-"+name+"-"+width+".png")});
    }
  }
  await open("/studio/horror");
  if(await page.locator("#shuffle-idea").count()){
    const button=page.getByRole("button",{name:"Surprise me"});
    await button.click();
    const idea=await page.locator("#idea").inputValue();
    await button.click();
    assert.notEqual(await page.locator("#idea").inputValue(),idea);
    assert.ok(await page.locator("#idea").isEditable());
  }
  const forbidden=await ctx.request.post(host+"/api/night/write",{headers:{origin:host},data:{language:"ru",mode:"horror",tone:"quiet",length:"short",idea:"Старый маяк"}});
  assert.equal(forbidden.status(),400);
  await open("/studio/podcast?ui=ru&source=case:blackwater-ledger");
  assert.equal(await page.locator("#material").inputValue(),"case:blackwater-ledger");
  assert.equal(await page.locator("#spoken-lang,[data-lang]").count(),0);
  await page.locator("#make-night").click();await page.waitForURL("**/listen/*");
  assert.match(await page.locator(".night-class").innerText(),/DEMO/i);
  if(process.platform==="win32"){
    await page.waitForFunction(()=>document.querySelector("#night-audio")?.duration>3,null,{timeout:90000});
    assert.equal(listened.at(-1),"en");
  }
  await page.evaluate(async()=>{
    const store=await import("/js/night-store.js");
    await store.saveEpisode({id:"previous-ru",title:"Старый маяк",text:"Старый маяк. Давно сохранённый рассказ.",language:"ru",voice:"warm",label:"FICTION",origin:"Private horror story",art:"blackwater",sources:[],created:1});
    const recording=await fetch("/samples/voice-en-warm.wav").then(r=>r.blob());
    await store.saveRecording("previous-ru",recording);
  });
  const requests=listened.length;
  await open("/listen/previous-ru?ui=ru");
  assert.equal(await page.locator("h1").innerText(),"Старый маяк");
  assert.equal(await page.locator("html").getAttribute("lang"),"en");
  await page.waitForFunction(()=>document.querySelector("#night-audio")?.duration>1);
  assert.equal(listened.length,requests);
  assert.deepEqual(errors,[]);
  console.log("PASS English edition with legacy Russian browser settings, original saved sessions, artwork, responsive layouts, sample playback, story starters and dossier narration.");
} finally {
  await browser?.close();
  await new Promise((resolve) => srv.close(resolve));
  db.close();
  await rm(wd, { recursive: true, force: true });
}

