import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

if (!process.argv[2]) throw Error("Pass the URL of a running public edition with its audio pack.");
const base = new URL(process.argv[2]).origin;
const executablePath = [
  process.env.CHROME_PATH,
  join(process.env.PROGRAMFILES || "", "Google/Chrome/Application/chrome.exe"),
  "/usr/bin/chromium",
  "/usr/bin/google-chrome",
].find(path => path && existsSync(path));
const browser = await chromium.launch({executablePath});
try {
  const p=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(new URL(r.url()).origin===base && new URL(r.url()).pathname.startsWith("/api/"))errors.push("Unexpected request: "+r.url());});
  await p.goto(base);
  await p.locator("#room-title").waitFor();
  assert.equal(await p.locator(".action-print").count(),4);
  await p.locator("#radio-play").click();
  await p.waitForFunction(()=>document.querySelector("#room-audio").currentTime>0);
  console.log("Home and radio play on a phone viewport.");
  await p.goto(base+"/studio/podcast?source=db-cooper");
  await p.locator("#make-night").click();
  await p.waitForURL(url=>url.pathname==="/listen" && !!url.searchParams.get("id"));
  const episode=p.url();
  const a=p.locator("#toggle-tape");
  await a.waitFor();
  await p.waitForFunction(()=>document.querySelector("#night-audio").duration>10);
  assert.equal((await p.reload()).status(),200);
  await p.locator("#episode-board [data-thread]").first().click();
  await p.getByRole("link",{name:"My boards",exact:true}).click();
  await p.reload();
  await p.locator(".profile-board-list a").first().click();
  assert.equal(p.url().split("#")[0],episode);
  await p.locator("#episode-board").waitFor();
  console.log("Podcast created with playable audio and board reopened from profile.");
  await p.goto(base);
  const id = new URL(episode).searchParams.get("id");
  await p.locator("#tape-select").selectOption(id);
  const boardLink = p.locator("#open-tape");
  assert.ok(await boardLink.isVisible());
  await boardLink.click();
  assert.equal(p.url(),episode+"#episode-board");
  await p.locator("#episode-board").waitFor();
  console.log("The radio opens the saved episode's own board.");
  await p.goto(base+"/desk");
  await p.locator("#new-case [name=title]").fill("Night field notes");
  await p.getByRole("button",{name:"Create case"}).click();
  await p.waitForURL(url=>url.pathname==="/desk" && !!url.searchParams.get("id"));
  assert.equal((await p.reload()).status(),200);
  await p.getByRole("heading",{name:"Night field notes",exact:true}).waitFor();
  console.log("Personal case opens after reload.");
  await p.goto(base+"/studio/horror");
  await p.locator("#make-night").click();
  await p.waitForURL(url=>url.pathname==="/listen" && !!url.searchParams.get("id"));await a.waitFor();
  console.log("Guided fiction creates playable audio.");
  await p.goto(base+"/mysteries");await p.locator(".episode-board summary").first().click();
  await p.goto(base+"/cases");await p.getByRole("heading",{name:"Case Files",exact:true}).waitFor();
  await p.setViewportSize({width:1440,height:900});
  await p.goto(base+"/");await p.locator("#room-title").waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
