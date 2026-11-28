import {check} from "./db.ts";
export type Turn={role:"host"|"partner";text:string};
type Line={voice_id:string;text:string};

export function dialogueBatches(turns:Turn[], host:string, partner:string) {
  const batches:Line[][]=[];let batch:Line[]=[], count=0;
  for(const turn of turns){
    let rest=turn.text.trim();
    while(rest){
      const head=rest.slice(0,1800);
      const wrap=rest.length<=1800?head.length:Math.max(head.lastIndexOf(". "),head.lastIndexOf("? "),head.lastIndexOf("! "))+1;
      const size=wrap>0?wrap:head.lastIndexOf(" ")>0?head.lastIndexOf(" "):head.length;
      const text=rest.slice(0,size).trim();rest=rest.slice(size).trim();
      if(count+text.length>1950){batches.push(batch);batch=[];count=0;}
      batch.push({voice_id:turn.role==="host"?host:partner,text});count+=text.length;
    }
  }
  if(batch.length)batches.push(batch);
  return batches;
}
export async function recordDialogue(turns:Turn[],key:string,host:string,partner:string) {
  check(host!==partner,"Choose two different ElevenLabs voices for conversation.",503);
  const batches=dialogueBatches(turns,host,partner), parts:Buffer[]=[];
  const deadline=AbortSignal.timeout(120000);
  for(let i=0;i<batches.length;i++){
    const result=await fetch("https://api.elevenlabs.io/v1/text-to-dialogue?output_format=pcm_24000",{
      method:"POST",headers:{"Content-Type":"application/json","xi-api-key":key},
      body:JSON.stringify({model_id:"eleven_v3",inputs:batches[i],language_code:"en",
        previous_text:batches[i-1]?.at(-1)?.text.slice(-100),future_text:batches[i+1]?.[0].text.slice(0,100)}),
      signal:deadline,
    });
    check(result.ok && !result.headers.get("content-type")?.includes("json"),"ElevenLabs could not finish the dialogue. Your minutes are available again.",502);
    const pcm=Buffer.from(await result.arrayBuffer());
    check(pcm.length>2 && pcm.length%2===0,"Incomplete dialogue audio.",502);
    parts.push(pcm);
  }
  const size=parts.reduce((n,b)=>n+b.length,0),header=Buffer.alloc(44);
  header.write("RIFF");header.writeUInt32LE(size+36,4);header.write("WAVEfmt ",8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(24000,24);header.writeUInt32LE(48000,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
  header.write("data",36);header.writeUInt32LE(size,40);
  return Buffer.concat([header,...parts]);
}
