import {readFileSync} from "node:fs";
import {one,rows,check,Problem,type DB,type Row} from "./db.ts";
type Photo={id:string; key?:string; query:string; title:string; creator:string; page:string; license:string; licenseUrl:string; caption:string; src:string};
const archive=JSON.parse(readFileSync(new URL("../fixtures/photo-credits.json",import.meta.url),"utf8")) as Photo[];
const stem=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const excluded=/\b(nsfw|nude|naked|nudity|sexual|porn|erotic|corpse|bloody|gore|autopsy|graphic violence|crime scene|dissection|execution|torture)\b|обнаж|порно|расчлен|вскрыти|труп|эроти|18\+/i;
const mapped:[RegExp,string][]=[
 [/dahmer|дам[м]?ер|milwaukee investigation/i,"Milwaukee County Courthouse"],[/ruby slippers|wizard of oz|terry jon martin/i,"Judy Garland Museum"],
  [/db cooper|d\.b\. cooper|dan cooper|купер/i,"Portland International Airport terminal"],[/rendlesham|рендлеш/i,"Rendlesham Forest"],
  [/ghost|призрак|мистик/i,"ghost stereograph"],[/tremonton|тремонтон/i,"Tremonton Utah"],[/aguadilla|агуадиль/i,"Crash Boat Beach Aguadilla sunset"],[/saint.malo|сен.мало/i,"Saint Malo ramparts"],[/^(ufo|uap|нло)$/i,"Rendlesham UFO"],
  [/lighthouse|маяк/i,"Point Reyes lighthouse fog"],[/last train|after midnight|поезд/i,"abandoned railway station platform"]];
const active=new Map<string,Promise<boolean>>();
function mappedQuery(raw:string){return mapped.find(([rx])=>rx.test(raw))?.[1]||raw;}
function candidate(row:Row,q:string):Photo|undefined {
  if(row.mature!==false || !Array.isArray(row.unstable__sensitivity) || row.unstable__sensitivity.length ||
    !/^[a-f0-9-]{36}$/.test(row.id) || !["by","by-sa","cc0","pdm"].includes(row.license) ||
    !row.creator || !row.title || excluded.test([row.title,...(row.tags||[]).map((t:Row)=>t.name)].join(" ")) ||
    !/^https:\/\//.test(row.foreign_landing_url) || !/^https:\/\/creativecommons\.org\//.test(row.license_url))return;
  return {id:row.id,query:q,title:row.title,creator:row.creator,page:row.foreign_landing_url,license:row.license.toUpperCase()+" "+row.license_version,
    licenseUrl:row.license_url,caption:row.title,src:"/api/photos/image/"+row.id};
}
async function lookup(db:DB,q:string){
  const key=stem(q);
  if(one(db,"SELECT checked FROM photo_searches WHERE query=? AND checked>?",key,Date.now()-86400000))return true;
  const url=new URL("https://api.openverse.org/v1/images/");
  url.search=new URLSearchParams({q,mature:"false",license:"by,by-sa,cc0,pdm",page_size:"12"}).toString();
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(5500),headers:{"User-Agent":"217Studio/1.0 (licensed photo discovery)"}});
    if(!response.ok)return false;
    const data=await response.json() as Row;
    for(const row of data.results||[]){const p=candidate(row,q);if(p&&!archive.some(a=>a.id===p.id))
      db.prepare("INSERT OR IGNORE INTO photo_reviews(id,query,info) VALUES(?,?,?)").run(p.id,key,JSON.stringify(p));}
    db.prepare("INSERT OR REPLACE INTO photo_searches VALUES(?,?)").run(key,Date.now());return true;
  }catch{return false;}
}
export async function photoSearch(db:DB,raw:unknown,live:boolean) {
  check(typeof raw==="string" && raw.trim().length>=2 && raw.length<=120,"Enter a person, place or photo subject.");
  if(excluded.test(raw))return {photos:[],status:"restricted"};
  const q=mappedQuery(raw.trim()),terms=stem(q).split(" ");
  let online=false;
  if(live){
    const key=stem(q);let pending=active.get(key);if(!pending){pending=lookup(db,q).finally(()=>active.delete(key));active.set(key,pending);}
    online=await pending;
  }
  const approved=[...archive,...rows(db,"SELECT info FROM photo_reviews WHERE state='approved'").map(r=>JSON.parse(r.info) as Photo)];
  const photos=approved.filter(p=>terms.every(t=>stem([p.query,p.title,p.caption,p.key||""].join(" ")).includes(t))).slice(0,8);
  return {photos,status:live?(online?"searched":"offline"):"cached"};
}
export function photoCredits(){return archive;}
export function reviewList(db:DB){return rows(db,"SELECT info FROM photo_reviews WHERE state='pending' ORDER BY created DESC LIMIT 50").map(r=>JSON.parse(r.info));}
export async function reviewPhoto(db:DB,id:unknown,decision:unknown){
  check(typeof id==="string" && /^[a-f0-9-]{36}$/.test(id),"Invalid photo.");
  check(decision==="approve"||decision==="reject","Choose a review decision.");
  check(one(db,"SELECT id FROM photo_reviews WHERE id=? AND state='pending'",id),"Photo is no longer pending.",409);
  if(decision==="reject"){db.prepare("UPDATE photo_reviews SET state='rejected' WHERE id=?").run(id);return;}
  const reviewed=one(db,"SELECT image IS NOT NULL AS seen FROM photo_reviews WHERE id=?",id);
  check(reviewed?.seen,"Open the exact preview before approving it.",409);
  db.prepare("UPDATE photo_reviews SET state='approved' WHERE id=? AND state='pending'").run(id);
}
export async function photoPreview(db:DB,id:string){
  const item=one(db,"SELECT image,mime FROM photo_reviews WHERE id=? AND state=\u0027pending\u0027",id);
  check(item,"Pending photo unavailable.",404);if(item.image)return {bytes:Buffer.from(item.image),mime:String(item.mime)};
  const r=await fetch("https://api.openverse.org/v1/images/"+encodeURIComponent(id)+"/thumb/",{signal:AbortSignal.timeout(7000),redirect:"error"});
  if(!r.ok)throw new Problem(502,"The licensed preview is unavailable.");
  const bytes=Buffer.from(await r.arrayBuffer());
  check(bytes.length<=3000000 && bytes[0]===255 && bytes[1]===216,"A bounded JPEG preview is required.",422);
  db.prepare("UPDATE photo_reviews SET image=?,mime='image/jpeg' WHERE id=? AND image IS NULL").run(bytes,id);
  return {bytes:Buffer.from(one(db,"SELECT image FROM photo_reviews WHERE id=?",id)!.image),mime:"image/jpeg"};
}
