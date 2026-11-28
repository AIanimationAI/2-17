import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {mkdtemp,mkdir,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {chromium} from "playwright-core";
import {database} from "../server/db.ts";
import {seed} from "../server/seed.ts";
import {app} from "../server/http.ts";
const db=database(":memory:");seed(db);
const server=app(db,"qa");await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const base="http://127.0.0.1:"+server.address().port;
const dir=await mkdtemp(join(tmpdir(),"217-dossier-"));
const chrome=[process.env.CHROME_PATH,join(process.env.PROGRAMFILES||"","Google/Chrome/Application/chrome.exe"),"/usr/bin/chromium"].find(s=>s&&existsSync(s));
let browser;
try{
  browser=await chromium.launch({executablePath:chrome});
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const p=await ctx.newPage();p.setDefaultTimeout(25000);
  const errors=[];p.on("pageerror",err=>errors.push(err.message));
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),p.url());
  await p.goto(base);await p.getByRole("link",{name:"Mysteries",exact:true}).click();
  await p.getByRole("heading",{name:"Mysteries",exact:true}).waitFor();await fits();
  await p.locator(".episode-board > summary").click();
  await p.getByRole("button",{name:"Explore how the sighting was documented"}).focus();
  await p.keyboard.press("Enter");
  assert.equal(await p.getByRole("heading",{name:"How the report documents the sighting"}).count(),1);
  await p.getByRole("button",{name:/Hear this passage/}).click();
  await p.waitForFunction(()=>document.querySelector(".mystery-listen audio").currentTime >= 24 && !document.querySelector(".mystery-listen audio").paused);
  assert.equal(await p.locator('.file-pin[aria-current="step"]').getAttribute("data-note"),"archive");
  assert.ok((await p.getByRole("link",{name:"Open archive source"}).getAttribute("href")).includes("nationalarchives.gov.uk"));
  await fits();
  await p.getByRole("link",{name:/One sheet from Rendlesham Forest/}).click();
  assert.equal(await p.getByLabel("Start from").inputValue(),"rendlesham-lights");
  await p.getByRole("searchbox").fill("НЛО");
  assert.equal(await p.locator(".free-match audio").getAttribute("src"),"/samples/rendlesham-conversation.wav");
  assert.equal(await p.locator(".case-match:not(.free-match)").count(),4);
  await p.locator(".free-match .episode-board > summary").click();
  await p.getByRole("button",{name:"Explore the connection between the forest and the reported lights"}).click();
  assert.equal(await p.getByRole("heading",{name:"Why the forest and the lights are connected"}).count(),1);
  assert.equal(new URL(p.url()).pathname,"/studio/podcast");
  await p.getByRole("link",{name:"My desk"}).click();
  await p.getByLabel("Case name").fill("Milwaukee reading notes");await p.getByRole("button",{name:"Create case"}).click();
  await p.getByLabel("Field notes").fill("Compare the FBI retrospective with the public records decision. Private note for this test.");
  await p.getByLabel("Source links").fill("https://www.fbi.gov/news/stories/serial-killers-part-7-jeffrey-dahmer");
  await p.getByText("Cover artwork",{exact:true}).click();await p.locator("input[type=file]").setInputFiles(resolve("public/art/field-ledger.webp"));
  await p.getByRole("button",{name:"Save notes"}).click();await p.getByText("Notes saved.",{exact:true}).waitFor();
  const desk=p.url();await p.reload();await p.locator(".desk-cover").waitFor();await fits();
  await p.goto(base+"/studio/podcast?q="+encodeURIComponent("private note for this test"));
  await p.getByRole("link",{name:/Milwaukee reading notes.*Open case/i}).waitFor();
  await p.getByRole("searchbox").fill("An unlisted tower archive");
  await p.getByRole("link",{name:"Start a personal case"}).click();
  assert.equal(await p.getByRole("textbox",{name:"Case name"}).inputValue(),"An unlisted tower archive");
  await p.goto(base+"/studio/podcast?q="+encodeURIComponent("кража музея"));
  await p.getByRole("heading",{name:/ruby slippers theft/i}).waitFor();
  await p.goto(base+"/studio/podcast?q=Jeffrey+Dahmer");
  await p.getByRole("heading",{name:"Ready to play"}).waitFor();await p.locator(".case-match").getByRole("button",{name:"Create & listen"}).click();
  await p.waitForURL("**/listen/*");const first=p.url();
  if(process.platform==="win32"){
    await p.locator("#toggle-tape").waitFor({timeout:95000});await p.locator("#night-audio").evaluate(a=>a.pause());
    await p.getByText("Transcript",{exact:true}).click();
    assert.ok(await p.locator(".night-transcript strong").count()>=4);
    await p.getByRole("link",{name:"File in my desk"}).click();await p.locator(".desk-row").first().click();await p.locator("#attach-now").click();
    await p.locator(".desk-record a").click();await p.locator("#toggle-tape").waitFor();
    await p.getByText("Download audio dossier",{exact:true}).click();
    const download=async()=>{const waiting=p.waitForEvent("download");await p.getByRole("button",{name:"Download dossier"}).click();return await waiting;};
    const example=await download();const sample=join(dir,"episode.html");await example.saveAs(sample);
    if(process.env.STUDIO_EXPORT_DIR){
      const folder=resolve(process.env.STUDIO_EXPORT_DIR);await mkdir(folder,{recursive:true});
      await example.saveAs(join(folder,"217-The-Milwaukee-File.html"));
      await p.getByText("Playback options",{exact:true}).click();
      const next=p.waitForEvent("download");await p.locator("#download-audio").click();await (await next).saveAs(join(dir,"episode.wav"));
      if(process.env.STUDIO_FEATURED_AUDIO)await (await next).saveAs(resolve(process.env.STUDIO_FEATURED_AUDIO));
    }
    await p.getByLabel("Include case notes and artwork").selectOption({label:"Milwaukee reading notes"});
    const withNotes=await download();const personal=join(dir,"with-notes.html");await withNotes.saveAs(personal);
    const viewer=await browser.newContext({offline:true,viewport:{width:390,height:844}});const file=await viewer.newPage();
    for(const [path,notes] of [[sample,false],[personal,true]]){
      await file.goto(pathToFileURL(path).href);
      await file.waitForFunction(()=>[...document.images].every(i=>i.naturalWidth>0)&&document.querySelector("audio").duration>20);
      assert.equal((await file.locator("body").innerText()).includes("Private note for this test."),notes);
      assert.ok(await file.getByRole("link",{name:/Wisconsin Court of Appeals/}).count());
      assert.ok(await file.getByRole("heading",{name:"Photographic record"}).count());
      assert.ok(await file.locator('a[href*="creativecommons.org"]').count());
      const seconds=await file.locator("audio").evaluate(async a=>{await a.play();return a.duration;});console.log("Offline dossier duration",seconds);
      assert.equal(await file.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    }
    await viewer.close();
    await p.goto(desk);await p.getByRole("button",{name:"Make an episode"}).click();
    await p.getByRole("button",{name:"Create & listen"}).click();
    await p.getByRole("button",{name:"Add studio minutes"}).click();
    await p.getByRole("button",{name:/10 minutes/}).click();
    await p.getByRole("button",{name:"Confirm test purchase"}).click();
    await p.getByRole("link",{name:"Return to recording"}).click();await p.getByRole("button",{name:/Record for \d+ studio min/}).click();
    await p.locator("#toggle-tape").waitFor({timeout:90000});
    await p.goto(base+"/studio/minutes");assert.equal(await p.locator(".balance strong").innerText(),"9");
    await p.goto(first);await p.locator("#toggle-tape").waitFor();
    await p.goto(base+"/studio/minutes");assert.equal(await p.locator(".balance strong").innerText(),"9");
  }
  for(const width of [320,390,1440]){
    await p.setViewportSize({width,height:860});
    for(const url of [desk,base+"/desk",base+"/studio/minutes",first]){await p.goto(url);await p.locator("h1").waitFor();await fits();}
  }
  await p.goto(first + "#episode-board");
  const board = p.locator("#episode-board");
  await board.getByRole("button", {name:/Context photograph.*Milwaukee/i}).first().click();
  assert.ok(await board.locator('.file-actions a[href*="creativecommons.org"]').count());
  const picker = board.getByLabel("Follow a thread");
  await picker.selectOption({label:"The prison records request"});
  await board.locator("[data-thread]").last().focus();
  await p.keyboard.press("Enter");
  assert.match(await board.locator(".file-explanation").innerText(), /WTMJ’s request for prison records/);
  assert.ok(await board.locator('.file-actions a[href*="wicourts.gov"]').count());

  await p.goto(base+"/studio/podcast");
  const material = p.getByLabel("Start from");
  const demo = await material.locator('optgroup[label*="fictional"] option').first().getAttribute("value");
  await material.selectOption(demo);
  await p.locator("#make-night").click();
  await p.waitForURL("**/listen/*");
  const demoUrl = p.url();
  await board.locator("[data-thread]").last().click();
  assert.ok(await board.locator('.file-explanation a[href^="/demo-records/"]').count());
  await board.getByRole("button", {name:/Demo record/i}).last().click();
  assert.match(await board.locator(".file-explanation").innerText(), /Demo record/);
  await fits();

  await p.goto(base+"/studio/podcast?source=paste");
  await p.getByLabel("Kind of story").selectOption("record");
  await p.getByLabel("Your story text").fill("We kept the station log.\n\nThe final entry was made at dawn.");
  await p.locator("#make-night").click();
  await p.waitForURL("**/listen/*");
  await board.locator("[data-thread]").last().click();
  assert.match(await board.locator(".file-explanation").innerText(), /final entry was made at dawn/);
  assert.equal(await board.locator(".file-explanation a").count(),0);

  await board.getByRole("link",{name:"My boards"}).click();
  const list = p.locator(".profile-board-list");
  const firstPath = new URL(first).pathname + "#episode-board";
  const demoPath = new URL(demoUrl).pathname + "#episode-board";
  await list.locator(`a[href="${firstPath}"]`).waitFor();
  await p.reload();
  await list.locator(`a[href="${demoPath}"]`).waitFor();
  assert.equal(await list.locator(`a[href="${firstPath}"]`).count(),1);
  if(process.platform === "win32") {
    const personal = list.getByRole("link",{name:/Milwaukee reading notes/});
    assert.match(await personal.locator("img").getAttribute("src"), /^data:image\/jpeg/);
  }
  await list.locator(`a[href="${firstPath}"]`).click();
  await board.locator("[data-thread]").first().click();
  assert.equal(await board.getByRole("heading",{name:"How the photograph fits"}).count(),1);
  for(const width of [320,390,1440]) {
    await p.setViewportSize({width,height:850});
    await fits();
    assert.ok(await board.locator("img").first().evaluate(img=>img.naturalWidth>0));
  }
  const stored = await p.evaluate(async () => {
    const store = await import("/js/night-store.js");
    return (await store.nights()).filter(e => e.kind === "podcast").map(e => e.board?.trails.length);
  });
  assert.ok(stored.length >= 3 && stored.every(n => n > 0));
  await p.evaluate(async () => {
    const {saveEpisode} = await import("/js/night-store.js");
    await saveEpisode({id:"old-tape", title:"Older field recording", label:"PERSONAL ACCOUNT", origin:"Private reading · supplied by you",
      text:"The clock stopped. The entry book was still open.", art:"platform", voice:"warm", created:123, sources:[]});
  });
  await p.goto(base+"/desk/profile#boards");
  await list.getByRole("link",{name:/Older field recording/}).click();
  await board.getByRole("button",{name:/Transcript excerpt.*entry book/}).click();
  assert.match(await board.locator(".file-explanation p").innerText(), /entry book/);
  const stranger = await browser.newContext();
  const other = await stranger.newPage();
  await other.goto(base+"/desk/profile#boards");
  await other.getByText("Your first board will appear here when you make a podcast.").waitFor();
  await other.goto(first);
  await other.getByRole("heading",{name:"Session unavailable"}).waitFor();
  await stranger.close();
  console.log("PASS saved podcast boards, event citations, personal excerpts, photo credits, profile isolation and responsive layout.");
  assert.deepEqual(errors,[]);console.log("PASS private desk, minute checkout and illustrated offline audio dossier.");
}finally{await browser?.close();await new Promise(ok=>server.close(ok));db.close();await rm(dir,{recursive:true,force:true});}
