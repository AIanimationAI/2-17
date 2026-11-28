import test from "node:test";
import assert from "node:assert/strict";
import {database} from "../server/db.ts";
import {photoSearch,reviewList,reviewPhoto,photoPreview} from "../server/photos.ts";
test("only reviewed licensed photos reach the listening room",async()=>{
 const db=database(":memory:"),original=globalThis.fetch, id="ff222222-1111-4444-8888-001111111111";
 const safe={id,title:"Tower courtyard",creator:"Museum photographer",license:"by",license_version:"4.0",license_url:"https://creativecommons.org/licenses/by/4.0/",foreign_landing_url:"https://example.org/museum/tower",mature:false,unstable__sensitivity:[],tags:[]};
 let network=0;
 globalThis.fetch=async input=>{
   network++;const u=new URL(String(input));assert.equal(u.hostname,"api.openverse.org");
   if(u.pathname.includes("/thumb/"))return new Response(new Uint8Array([255,216,255,217]));
   assert.equal(u.searchParams.get("mature"),"false");
   return Response.json({results:[safe,{...safe,id:"aa222222-1111-4444-8888-001111111111",mature:true},{...safe,id:"bb222222-1111-4444-8888-001111111111",unstable__sensitivity:["graphic"]}]});
 };
 try{
  assert.equal((await photoSearch(db,"gore photographs",true)).status,"restricted");assert.equal(network,0);
  assert.equal((await photoSearch(db,"Tower courtyard",true)).photos.length,0);
  assert.equal(reviewList(db).length,1);assert.equal((await photoSearch(db,"Tower courtyard",true)).photos.length,0);assert.equal(network,1);
  await assert.rejects(()=>reviewPhoto(db,id,"approve"));await photoPreview(db,id);await reviewPhoto(db,id,"approve");
  assert.equal((await photoSearch(db,"Tower courtyard",false)).photos[0].creator,"Museum photographer");assert.equal(reviewList(db).length,0);
  globalThis.fetch=async()=>{throw Error("offline");};const cached=await photoSearch(db,"Джеффри Даммер",true);assert.equal(cached.status,"offline");assert.ok(cached.photos.length);
 }finally{globalThis.fetch=original;db.close();}
});
