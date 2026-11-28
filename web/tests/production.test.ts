import test from "node:test";
import assert from "node:assert/strict";
import {createHmac,randomUUID} from "node:crypto";
import {database,one} from "../server/db.ts";
import {app} from "../server/http.ts";

test("minute checkout, trial, reservation, retries and test-provider fulfillment",async()=>{
  const db=database(":memory:"),server=app(db,"test");
  await new Promise<void>(ok=>server.listen(0,"127.0.0.1",ok));
  const address=server.address();assert.ok(address && typeof address==="object");
  const host="http://127.0.0.1:"+address.port, originalFetch=globalThis.fetch;
  const config={NIGHT_NARRATION:"elevenlabs",ELEVENLABS_API_KEY:"mock-voice-key",ELEVENLABS_VOICE_WARM:"testvoice",ELEVENLABS_VOICE_LOW:"testpartner",NIGHT_CHECKOUT:"simulator",STRIPE_TEST_SECRET_KEY:"sk_test_mock",STRIPE_TEST_WEBHOOK_SECRET:"whsec_mock"};
  const originalEnv=Object.fromEntries(Object.keys(config).map(k=>[k,process.env[k]]));
  Object.assign(process.env,config);
  let cookie="",failed=true, calls=0,providerSession:Record<string,any>={};
  globalThis.fetch=async(url,init)=>{
    if(String(url).includes("/v1/text-to-dialogue")){
      const body=JSON.parse(String(init?.body));assert.equal(body.model_id,"eleven_v3");
      assert.ok(body.inputs.every((line:{voice_id:string})=>["testvoice","testpartner"].includes(line.voice_id)));
      assert.ok(body.inputs.reduce((n:number,l:{text:string})=>n+l.text.length,0)<=2000);
      return new Response(Buffer.alloc(4800),{headers:{"Content-Type":"audio/pcm"}});
    }
    if(String(url).startsWith("https://api.elevenlabs.io/v1/")){
      calls++;
      const body=JSON.parse(String(init?.body));
      assert.equal(body.model_id,"eleven_flash_v2_5");assert.equal(body.voice_settings.speed,.88);
      await new Promise(r=>setTimeout(r,60));
      return failed?new Response(null,{status:429}):new Response(Buffer.alloc(128,1),{headers:{"content-type":"audio/mpeg"}});
    }
    if(String(url).startsWith("https://api.stripe.com/")){
      if(init?.method==="POST"){
        const form=init.body as URLSearchParams;
        providerSession={id:"cs_test_mock",livemode:false,client_reference_id:form.get("client_reference_id"),mode:"payment",amount_total:299,currency:"usd",payment_status:"unpaid",url:"https://checkout.stripe.com/c/pay/cs_test_mock"};
      }
      return Response.json(providerSession);
    }
    throw Error("Unexpected outbound request");
  };
  const post=async(action:string,data:Record<string,unknown>={},owner=cookie)=>{
    const r=await originalFetch(host+"/api/studio/"+action,{method:"POST",headers:{Origin:host,"content-type":"application/json",Cookie:owner},body:JSON.stringify(data)});
    if(!cookie)cookie=r.headers.get("set-cookie")?.split(";")[0]||"";
    return r;
  };
  try{
    await post("wallet");
    const script={id:randomUUID(),text:"A quiet case for the production test.",language:"en",voice:"warm",style:"night",acceptedCost:0};
    assert.equal((await (await post("quote",script)).json()).trial,true);
    assert.equal((await post("render",script)).status,502);
    assert.equal((await (await post("wallet")).json()).trial_used,0);
    failed=false;
    const pair=await Promise.all([post("render",script),post("render",script)]);
    assert.deepEqual(pair.map(p=>p.status).sort(),[200,409]);
    assert.equal((await post("render",script)).headers.get("content-type"),"audio/mpeg");
    assert.equal(calls,2);
    const second={...script,id:randomUUID(),acceptedCost:1};
    assert.equal((await post("render",second)).status,402);
    const order=await (await post("checkout",{minutes:10})).json();
    const id=new URL(order.url,host).searchParams.get("order");
    assert.equal((await post("order",{id,decision:"confirm"},"")).status,404);
    for(let i=0;i<2;i++)assert.equal((await (await post("order",{id,decision:"confirm"})).json()).balance,10);
    assert.equal((await post("render",second)).status,200);
    assert.equal((await (await post("wallet")).json()).minutes,9);
    await post("render",second);assert.equal(calls,3);
    const cancel=await (await post("checkout",{minutes:30})).json();
    const cid=new URL(cancel.url,host).searchParams.get("order");
    await post("order",{id:cid,decision:"cancel"});assert.equal((await (await post("order",{id:cid,decision:"confirm"})).json()).balance,9);
    process.env.NIGHT_CHECKOUT="stripe-test";
    assert.equal((await (await post("checkout",{minutes:10})).json()).url, "https://checkout.stripe.com/c/pay/cs_test_mock");
    const sid=providerSession.client_reference_id;
    assert.equal((await (await post("order",{id:sid,decision:"confirm"})).json()).status,"pending");
    providerSession.payment_status="paid";
    const raw=JSON.stringify({type:"checkout.session.completed",data:{object:providerSession}});
    const t=String(Math.floor(Date.now()/1000)),sign=createHmac("sha256","whsec_mock").update(t+"."+raw).digest("hex");
    const event=async(sig:string)=>originalFetch(host+"/api/studio/stripe-webhook",{method:"POST",body:raw,headers:{"stripe-signature":"t="+t+",v1="+sig}});
    assert.equal((await event("invalid")).status,400);
    assert.equal((await event(sign)).status,200);assert.equal((await event(sign)).status,200);
    assert.equal((await (await post("order",{id:sid})).json()).balance,19);
    const turns=[{role:"host",text:"Where does the record begin?"},{role:"partner",text:"Each record has its own date. ".repeat(80).trim()}];
    const dialogue={...script,id:randomUUID(),turns,text:turns.map(t=>t.text).join("\n\n")};
    const quote=await (await post("quote",dialogue)).json();
    const render=await post("render",{...dialogue,acceptedCost:quote.cost});assert.equal(render.status,200);
    const wav=Buffer.from(await render.arrayBuffer());
    assert.equal(wav.toString("ascii",0,4),"RIFF");assert.equal(wav.readUInt32LE(24),24000);
    assert.ok(wav.length>=9644);assert.equal(wav.readUInt32LE(40),wav.length-44);
    assert.equal(one(db,"SELECT status FROM studio_orders WHERE id=?",sid)?.status,"paid");
  }finally{
    globalThis.fetch=originalFetch;
    for(const [k,v] of Object.entries(originalEnv)){if(v===undefined)delete process.env[k];else process.env[k]=v;}
    await new Promise<void>(ok=>server.close(()=>ok()));db.close();
  }
});
