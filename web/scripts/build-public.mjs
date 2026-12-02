import { createHash, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import { database } from "../server/db.ts";
import { seed } from "../server/seed.ts";
import { app } from "../server/http.ts";
import { photoCredits, photoSearch } from "../server/photos.ts";
import { speakNight } from "../server/night.ts";

const appRoot = fileURLToPath(new URL("../", import.meta.url));
const dist = resolve(process.argv[2] || "dist");
const assets = join(appRoot, "public");
if (dist === resolve(assets) || dist === resolve(appRoot)) throw Error("Use a separate output directory.");
await cp(assets, dist, {recursive:true});
await mkdir(join(dist,"edition","recordings"),{recursive:true});
await mkdir(join(dist,"demo-records"),{recursive:true});
const html = (await readFile(join(assets,"index.html"),"utf8")).replace('<html lang="en">','<html lang="en" data-edition="public">');
await writeFile(join(dist,"index.html"),html);
const previousFallback = join(dist, "404.html");
if (existsSync(previousFallback) && (await readFile(previousFallback,"utf8")).includes('data-edition="public"')) {
  await unlink(previousFallback);
}

// Export only the published records from a fresh fixture database.
const db = database(":memory:");
seed(db);
const server = app(db, randomUUID());
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const origin = "http://127.0.0.1:"+server.address().port;
const fetchPublic = async path => {
  const res = await fetch(origin+path);
  if (!res.ok) throw Error("Cannot export "+path);
  return res;
};
const executablePath = [process.env.CHROME_PATH,join(process.env.PROGRAMFILES||"", "Google/Chrome/Application/chrome.exe"),"/usr/bin/chromium","/usr/bin/google-chrome"].find(p=>p && existsSync(p));
let browser;
try {
  const routes = {"/api/edition":await (await fetchPublic("/api/edition")).json()};
  const edition = routes["/api/edition"];
  const pages = ["studio/podcast","studio/horror","studio/minutes","desk","desk/profile","mysteries","archive","fiction","cases","brief","saved","workbook","collection","admin"];
  for (const [kind,rows] of [["case",edition.cases],["story",edition.stories]]) {
    for (const row of rows) {
      const key = "/api/"+kind+"/"+row.id;
      routes[key] = await (await fetchPublic(key)).json();
      pages.push(kind+"/"+row.id);
    }
  }
  for (const path of pages) {
    const file = join(dist,path+".html");
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,html);
  }
  await writeFile(join(dist,"_redirects"), "/listen/* /index.html 200\n/desk/* /index.html 200\n");
  const serialized = JSON.stringify(routes);
  const docs = [...new Set(serialized.match(/\/demo-records\/[\w-]+/g) || [])];
  for (const url of docs) await writeFile(join(dist,url+".html"),await (await fetchPublic(url)).text());
  const published = JSON.parse(serialized.replace(/\/demo-records\/[\w-]+/g, path=>path+".html"));

  browser = await chromium.launch({executablePath});
  const page = await browser.newPage();
  await page.goto(origin);
  const {queries,readings} = await page.evaluate(async edition => {
    const {catalogCases,caseConversation} = await import("/js/locales/en/case-podcasts.js");
    const {settings,guidedStory,dossierEpisode} = await import("/js/locales/en/night-content.js");
    const queries=[], readings=[];
    function conversation(id,script) {
      const turns = caseConversation(id,script.text,"timeline",false);
      readings.push({text:turns.map(t=>t.text).join("\n\n"), turns, style:"night"});
    }
    for (const item of catalogCases) {
      const script = item.read("timeline");
      queries.push(item.photoQuery || script.title);
      conversation(item.id,script);
    }
    for (const row of edition.cases) {
      const dossier = await (await fetch("/api/case/"+row.id)).json();
      conversation("case:"+row.id,dossierEpisode(dossier,"timeline"));
    }
    for (const setting of settings) for (const tone of ["quiet","eerie"]) for (let variant=0;variant<3;variant++)
      readings.push({text:guidedStory(setting,tone,variant).text,style:""});
    return {queries,readings};
  },edition);
  const matches = {};
  for (const query of queries) matches[query.toLowerCase()] = (await photoSearch(db,query,false)).photos;
  await writeFile(join(dist,"edition/catalog.json"),JSON.stringify({routes:published,photos:photoCredits(),matches}));
  const audio = {};
  const withAudio = process.argv.includes("--audio");
  for (const reading of readings) for (const voice of ["warm","low"]) {
    const sha = createHash("sha256").update(JSON.stringify([voice,reading.style,reading.text])).digest("hex");
    const path = "/edition/recordings/"+sha+".mp3";
    const file = join(dist,path);
    if (!existsSync(file) && withAudio) {
      const bytes = await speakNight({...reading,voice,language:"en"},AbortSignal.timeout(95000));
      const scratch = join(tmpdir(),"217-render-"+randomUUID()+".wav");
      const {unlink,rename} = await import("node:fs/promises");
      await writeFile(scratch,bytes);
      try {
        await promisify(execFile)(process.env.FFMPEG_PATH || "ffmpeg",["-y","-hide_banner","-loglevel","error","-i",scratch,"-ac","1","-codec:a","libmp3lame","-b:a","48k","-f","mp3",file+".part"],{windowsHide:true});
        await rename(file+".part",file);
      } finally {await unlink(scratch);}
    }
    if (existsSync(file)) audio[sha] = path;
  }
  await writeFile(join(dist,"edition/audio.json"),JSON.stringify(audio));
  console.log("Public studio ready:",edition.cases.length,"dossiers,",edition.stories.length,"stories,",Object.keys(audio).length,"recordings.");
} finally {await browser?.close(); await new Promise(ok=>server.close(ok));db.close();}
