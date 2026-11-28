import {createHash, randomBytes, randomUUID, timingSafeEqual, createHmac} from "node:crypto";
import type {IncomingMessage, ServerResponse} from "node:http";
import {check, one, rows, transaction, Problem, type DB, type Row} from "./db.ts";
import {recordDialogue,type Turn} from "./dialogue.ts";
import {speakNight} from "./night.ts";

const packs = [{minutes:10, cents:299}, {minutes:30, cents:699}];
const presets = {
  night: {speed:.88, stability:.78, words:128},
  documentary: {speed:1, stability:.66, words:150},
  evidence: {speed:.94, stability:.8, words:140},
};
export function speechProvider() {
  return process.env.NIGHT_NARRATION === "elevenlabs" ? "elevenlabs" : "local";
}
function checkoutProvider() {
  return process.env.NIGHT_CHECKOUT === "stripe-test" ? "stripe-test" : "simulator";
}
function walletId(db: DB, req: IncomingMessage, res: ServerResponse) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)studio_wallet=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hash = (v:string) => createHash("sha256").update(v).digest("hex");
  if (token && one(db,"SELECT id FROM studio_wallets WHERE id=?",hash(token))) return hash(token);
  const fresh = randomBytes(32).toString("hex");
  const id = hash(fresh);
  db.prepare("INSERT INTO studio_wallets(id) VALUES(?)").run(id);
  res.setHeader("Set-Cookie","studio_wallet="+fresh+"; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000");
  return id;
}
async function stripe(path:string, form?: URLSearchParams, key?:string) {
  const secret=process.env.STRIPE_TEST_SECRET_KEY;
  check(secret?.startsWith("sk_test_"),"Set a Stripe test secret key on the server.",503);
  const response=await fetch("https://api.stripe.com/v1/checkout/sessions"+path,{
    method:form?"POST":"GET", headers:{Authorization:"Bearer "+secret,...(key?{"Idempotency-Key":key}:{})},
    body:form,signal:AbortSignal.timeout(15000)
  });
  check(response.ok,"Stripe test checkout is temporarily unavailable.",503);
  const session=await response.json() as Row;
  check(session.livemode===false,"Only Stripe test payments are supported.",503);
  return session;
}
function settle(db:DB, order:Row) {
  transaction(db,()=>{
    const changed=db.prepare("UPDATE studio_orders SET status='paid' WHERE id=? AND status='pending'").run(order.id);
    if(changed.changes) db.prepare("UPDATE studio_wallets SET minutes=minutes+? WHERE id=?").run(order.minutes,order.wallet);
  });
}
function verifySession(db:DB, order:Row, session:Row) {
  check(session.livemode===false && session.id===order.stripe_id && session.client_reference_id===order.id &&
    session.currency==="usd" && session.amount_total===order.cents && session.mode==="payment","Payment details do not match this order.",409);
  if(session.payment_status==="paid") settle(db,order);
  else if(session.status==="expired") db.prepare("UPDATE studio_orders SET status='cancelled' WHERE id=? AND status='pending'").run(order.id);
}
export async function stripeNotification(db:DB, req:IncomingMessage) {
  const key=process.env.STRIPE_TEST_WEBHOOK_SECRET;
  check(checkoutProvider()==="stripe-test" && typeof key==="string" && key.startsWith("whsec_"),"Webhook unavailable.",503);
  const parts=String(req.headers["stripe-signature"]||"").split(",");
  const stamp=parts.find(p=>p.startsWith("t="))?.slice(2);
  check(stamp && Math.abs(Date.now()/1000-Number(stamp))<=300,"Invalid signature.",400);
  const chunks:Buffer[]=[];let size=0;
  for await(const part of req){size+=part.length;check(size<=262144,"Event too large.",413);chunks.push(part);}
  const raw=Buffer.concat(chunks);
  const expected=createHmac("sha256",key).update(stamp+".").update(raw).digest();
  check(parts.filter(p=>/^v1=[a-f0-9]{64}$/.test(p)).some(p=>timingSafeEqual(Buffer.from(p.slice(3),"hex"),expected)),"Invalid signature.");
  let event:Row;
  try {event=JSON.parse(raw.toString());} catch {throw new Problem(400,"Invalid event.");}
  if(["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type)){
    const session=event.data?.object;
    const order=session && one(db,"SELECT * FROM studio_orders WHERE id=? AND provider='stripe-test'",String(session.client_reference_id));
    if(order)verifySession(db,order,session);
  }
}
function recover(db:DB, wallet:string) {
  transaction(db,()=>{
    for(const job of rows(db,"SELECT * FROM studio_renders WHERE wallet=? AND audio IS NULL AND started < ?",wallet,Date.now()-180000)){
      db.prepare("UPDATE studio_wallets SET minutes=minutes+?, trial_used=trial_used-? WHERE id=?").run(job.cost,job.trial,wallet);
      db.prepare("DELETE FROM studio_renders WHERE wallet=? AND episode=?").run(wallet,job.episode);
    }
  });
}
export async function studioRequest(db:DB,req:IncomingMessage,res:ServerResponse,action:string,data:Row,host:string) {
  const wallet=walletId(db,req,res);
  recover(db,wallet);
  const balance=()=>one(db,"SELECT minutes,trial_used FROM studio_wallets WHERE id=?",wallet)!;
  if(action==="wallet") return {...balance(),packs,provider:checkoutProvider(),narrator:speechProvider(),
    pending:rows(db,"SELECT id FROM studio_orders WHERE wallet=? AND status='pending' ORDER BY rowid DESC LIMIT 5",wallet).map(r=>r.id)};
  if(action==="checkout"){
    const pack=packs.find(p=>p.minutes===data.minutes);
    check(pack,"Unknown minute pack.");
    const id=randomUUID(), provider=checkoutProvider();
    const next="/studio/minutes?order="+id+
      (typeof data.episode==="string" && /^[\w-]{1,80}$/.test(data.episode)?"&episode="+encodeURIComponent(data.episode):"");
    db.prepare("INSERT INTO studio_orders(id,wallet,minutes,cents,provider) VALUES(?,?,?,?,?)").run(id,wallet,pack.minutes,pack.cents,provider);
    if(provider==="simulator")return {url:next};
    const form=new URLSearchParams({mode:"payment",client_reference_id:id,"payment_method_types[0]":"card",
      success_url:"http://"+host+next,cancel_url:"http://"+host+next+"&cancelled=1",
      "line_items[0][quantity]":"1","line_items[0][price_data][currency]":"usd",
      "line_items[0][price_data][unit_amount]":String(pack.cents),
      "line_items[0][price_data][product_data][name]":pack.minutes+" studio minutes"});
    try {
      const session=await stripe("",form,id);
      check(typeof session.url==="string" && new URL(session.url).origin==="https://checkout.stripe.com","Invalid checkout session.",502);
      db.prepare("UPDATE studio_orders SET stripe_id=? WHERE id=?").run(session.id,id);
      return {url:session.url};
    }catch(error){db.prepare("UPDATE studio_orders SET status='failed' WHERE id=? AND status='pending'").run(id);throw error;}
  }
  if(action==="order"){
    const order=one(db,"SELECT * FROM studio_orders WHERE id=? AND wallet=?",String(data.id),wallet);
    check(order,"Order unavailable in this browser.",404);
    if(order.status==="pending"){
      if(order.provider==="simulator"){
        if(data.decision==="confirm")settle(db,order);
        if(data.decision==="cancel")db.prepare("UPDATE studio_orders SET status='cancelled' WHERE id=? AND status='pending'").run(order.id);
      }else if(order.stripe_id)verifySession(db,order,await stripe("/"+encodeURIComponent(order.stripe_id)));
    }
    return {...one(db,"SELECT id,status,minutes,cents,provider FROM studio_orders WHERE id=?",order.id), balance:balance().minutes};
  }
  check(action==="quote"||action==="render","Unknown studio action.",404);
  check(typeof data.id==="string" && /^[\w-]{1,80}$/.test(data.id),"Invalid episode.");
  check(typeof data.text==="string" && data.text.trim() && data.text.length<=16000 && data.language==="en","Choose an English script up to 16,000 characters.");
  check((data.voice==="warm" || data.voice==="low") && Object.hasOwn(presets,String(data.style)),"Choose a studio voice and style.");
  const preset=presets[data.style as keyof typeof presets];
  const turns:Turn[]|undefined=data.turns;
  check(turns===undefined || Array.isArray(turns) && turns.length>1 && turns.length<=100 &&
    turns.every(t=>t && (t.role==="host" || t.role==="partner") && typeof t.text==="string" && t.text.trim()) &&
    turns.map(t=>t.text).join("\n\n")===data.text,"Invalid dialogue transcript.");
  const fingerprint=createHash("sha256").update(JSON.stringify([data.text,data.style,data.voice,data.language,turns?.map(t=>t.role)??null])).digest("hex");
  const existing=one(db,"SELECT fingerprint,cost,trial,mime FROM studio_renders WHERE wallet=? AND episode=?",wallet,data.id);
  check(!existing||existing.fingerprint===fingerprint,"This recording uses a different script or style.",409);
  const account=balance(), estimate=Math.max(1,Math.ceil(data.text.trim().split(/\s+/).length/preset.words));
  const trial=account.trial_used===0 && !existing;
  const cost=existing ? existing.cost : trial ? 0 : estimate;
  if(action==="quote")return {cost,estimate,balance:account.minutes,ready:!!existing?.mime,trial:!!(existing?.trial||trial),provider:speechProvider()};
  if(existing){
    check(existing.mime,"This recording is still in progress. Try again shortly.",409);
    const blob=one(db,"SELECT audio FROM studio_renders WHERE wallet=? AND episode=?",wallet,data.id)!;
    return {bytes:Buffer.from(blob.audio),mime:existing.mime as string};
  }
  check(data.acceptedCost===cost,"The quote changed. Review the price again.",409);
  check(account.minutes>=cost,"Add studio minutes to record this episode.",402);
  const token=randomUUID();
  transaction(db,()=>{
    db.prepare("UPDATE studio_wallets SET minutes=minutes-?,trial_used=trial_used+? WHERE id=?").run(cost,Number(trial),wallet);
    db.prepare("INSERT INTO studio_renders(wallet,episode,fingerprint,cost,trial,started,token) VALUES(?,?,?,?,?,?,?)")
      .run(wallet,data.id,fingerprint,cost,Number(trial),Date.now(),token);
  });
  try{
    let bytes:Buffer, mime:string;
    if(speechProvider()==="elevenlabs"){
      const key=process.env.ELEVENLABS_API_KEY;
      const voice=data.voice==="low"?process.env.ELEVENLABS_VOICE_LOW:process.env.ELEVENLABS_VOICE_WARM;
      check(key && voice && /^[\w-]+$/.test(voice),"ElevenLabs needs a server API key and the selected voice ID.",503);
      if(turns){
        const partner=data.voice==="low"?process.env.ELEVENLABS_VOICE_WARM:process.env.ELEVENLABS_VOICE_LOW;
        check(partner && /^[\w-]+$/.test(partner),"Configure both ElevenLabs voice IDs for conversation.",503);
        bytes=await recordDialogue(turns,key,voice,partner);mime="audio/wav";
      }else {
      const response=await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+voice+"?output_format=mp3_44100_128",{
        method:"POST",headers:{"xi-api-key":key,"Content-Type":"application/json",Accept:"audio/mpeg"},
        body:JSON.stringify({text:data.text,model_id:"eleven_flash_v2_5",language_code:"en",
          voice_settings:{speed:preset.speed,stability:preset.stability,similarity_boost:.75}}),signal:AbortSignal.timeout(100000)});
      check(response.ok && response.headers.get("content-type")?.includes("audio/"),"ElevenLabs could not deliver the recording. Your minutes are available again.",502);
      bytes=Buffer.from(await response.arrayBuffer());mime="audio/mpeg";
      check(bytes.length>32,"Empty recording from ElevenLabs.",502);
      }
    }else {
      bytes=await speakNight({...data,style:data.style},AbortSignal.timeout(105000));mime="audio/wav";
    }
    db.prepare("UPDATE studio_renders SET audio=?, mime=? WHERE wallet=? AND episode=? AND token=?").run(bytes,mime,wallet,data.id,token);
    return {bytes,mime};
  }catch(error){
    transaction(db,()=>{
      const removed=db.prepare("DELETE FROM studio_renders WHERE wallet=? AND episode=? AND token=? AND audio IS NULL").run(wallet,data.id,token);
      if(removed.changes)db.prepare("UPDATE studio_wallets SET minutes=minutes+?,trial_used=trial_used-? WHERE id=?").run(cost,Number(trial),wallet);
    });
    if(error instanceof Problem)throw error;
    throw new Problem(503,"Recording interrupted. Your minutes are available again.");
  }
}
