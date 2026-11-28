"use strict";
const voicemailText="Front desk? I can hear the lobby clock from up here. This is room two seventeen. Would you leave the light on for me when I come down? The doors have started to close.";
const reconstructionText="The Orison Hotel. A fictional Night Line case. At two seventeen in the morning, a caller asked the night clerk to leave a light on. The caller said room two seventeen. The switchboard did register extension two seventeen at precisely that minute. But the floor plan gives that number to the service lift. It tells us where the line ended. It does not tell us who was speaking. Listen once more to the last thing the caller said. The doors have started to close.";
const key="217.nightline.orison.v1";
const byId=(id)=>document.getElementById(id);
let linked={log:false,plan:false};
try{const saved=JSON.parse(localStorage.getItem(key)||"null");if(saved)linked={log:saved.log===true,plan:saved.plan===true};}catch{}
const sheet=byId("sheet"),content=byId("sheet-content"),call=byId("voicemail"),ending=byId("final-audio");
const total=()=>Number(linked.log)+Number(linked.plan);
function persist(){try{localStorage.setItem(key,JSON.stringify(linked));}catch{}}
function refresh(){
  byId("count").textContent=total()+" / 2 linked";
  byId("log-action").textContent=linked.log?"✓ Linked to the call":"Examine record ↗";
  byId("plan-action").textContent=linked.plan?"✓ Extension identified":"Examine plan ↗";
  byId("ending").hidden=total()!==2;
  byId("reset").hidden=total()===0;
  if(total()===2){byId("summary").textContent="The log confirms extension 217. The plan assigns it to the service lift. Who picked up inside?";byId("ending-text").textContent=reconstructionText;}
  byId("instruction").textContent=total()===2?"Both records are linked. The reconstruction is ready.":total()===1?"One record linked. Open the other piece to finish tracing the line.":"Pull a pin toward its source, or open a record to check the connection.";
  for(const id of ["log","plan"])byId("ink-"+id).classList.toggle("linked",linked[id]);
  requestAnimationFrame(drawPaths);
}
function pin(id){const box=byId(id).getBoundingClientRect(),m=byId("case").getBoundingClientRect();return {x:box.left+box.width/2-m.left,y:box.top+box.height/2-m.top};}
function drawPaths(){
  const a=pin("phone-pin"),b=pin("log-pin"),c=pin("plan-pin"),w=byId("case").clientWidth;
  const mobile=w<510;
  const pathLog=mobile?
    `M${a.x} ${a.y} C${w*1.02} ${a.y+35} ${w*.95} ${b.y-34} ${w*.62} ${b.y-35} S${b.x+28} ${b.y-12} ${b.x} ${b.y}`:
    `M${a.x} ${a.y} C${w*.87} ${a.y+85} ${w*.66} ${b.y-24} ${w*.53} ${b.y-48} S${w*.48} ${b.y-102} ${b.x} ${b.y}`;
  const pathPlan=mobile?
    `M${b.x} ${b.y} C${w*.01} ${b.y+48} ${w*.07} ${c.y-42} ${w*.26} ${c.y-32} S${c.x-42} ${c.y+14} ${c.x} ${c.y}`:
    `M${b.x} ${b.y} C${w*.37} ${b.y-26} ${w*.55} ${c.y+74} ${c.x} ${c.y}`;
  for(const [name,d] of [["log",pathLog],["plan",pathPlan]])for(const prefix of ["ghost","ink"]){const p=byId(prefix+"-"+name);p.setAttribute("d",d);p.setAttribute("pathLength","1");}
}
const exhibits={
 log:{kind:"Telephone / Original record",title:"Switchboard log",detail:"Received at 02:17 AM. Find the incoming call in the night clerk’s log.",source:'<table class="record-table"><thead><tr><th>Time</th><th>Ext.</th><th>Entry</th></tr></thead><tbody><tr><td>01:56</td><td>204</td><td>Wake-up</td></tr><tr><td>02:17</td><td>217</td><td>Incoming</td></tr><tr><td>02:41</td><td>212</td><td>Internal</td></tr></tbody></table>',question:"Which extension placed the call?",choices:["204","217","212"],answer:"217",hint:"Match the time on the voicemail to the incoming entry.",proof:"The incoming call at 02:17 came from extension 217."},
 plan:{kind:"Maintenance / Original record",title:"Hotel floor plan",detail:"The night clerk kept this diagram beside the switchboard.",source:'<svg class="full-plan" viewBox="0 0 350 114" role="img" aria-label="Second-floor wiring diagram. Room 204 uses extension 204. The linen store uses extension 212. The service lift uses extension 217."><g fill="none" stroke="#c5d9d2" stroke-width="1.5"><path d="M10 12h330v76H10zM114 12v76m103-76v76M10 98h330"/></g><g fill="#fff5dc" font-size="12" font-family="monospace" text-anchor="middle"><text x="62" y="42">ROOM 204</text><text x="165" y="42">LINEN</text><text x="278" y="42">SERVICE LIFT</text><text x="62" y="66">EXT. 204</text><text x="165" y="66">EXT. 212</text><text x="278" y="66">EXT. 217</text></g></svg>',question:"Where does extension 217 end?",choices:["Room 204","Linen store","Service lift"],answer:"Service lift",hint:"Read the extension printed underneath each location.",proof:"The maintenance plan assigns extension 217 to the service lift."}
};
function openSheet(html){
  content.innerHTML=html;
  if(!sheet.open)sheet.showModal();
  byId("sheet-title").focus({preventScroll:true});
}
function sheetTitle(title){return '<h2 id="sheet-title" tabindex="-1">'+title+'</h2>';}
function closeSheet(){if(sheet.open)sheet.close();}
byId("close-sheet").onclick=closeSheet;
sheet.addEventListener("click",e=>{if(e.target!==sheet)return;const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet();});
function showProof(id){
  const exhibit=exhibits[id];
  openSheet('<p class="eyebrow">Evidence linked</p>'+sheetTitle(exhibit.title)+'<p class="bodycopy">'+exhibit.proof+'</p><button class="primary dialog-action" id="next-piece">'+(total()===2?"Open reconstruction":"Inspect the other record")+' →</button>');
  byId("next-piece").onclick=()=>{if(total()===2){closeSheet();byId("play-ending").focus();}else showExhibit(id==="log"?"plan":"log");};
}
function showExhibit(id){
  const x=exhibits[id];
  openSheet('<p class="eyebrow">'+x.kind+'</p>'+sheetTitle(x.title)+'<p class="bodycopy">'+x.detail+'</p>'+x.source+(linked[id]?'<p class="question">✓ '+x.proof+'</p><button class="text-btn" id="back-to-board">Back to caseboard</button>':'<p class="question">'+x.question+'</p><div class="choices">'+x.choices.map(v=>'<button type="button">'+v+'</button>').join("")+'</div><p class="hint" role="status"></p>'));
  if(linked[id]){byId("back-to-board").onclick=closeSheet;return;}
  for(const button of content.querySelectorAll(".choices button"))button.onclick=()=>{
    if(button.textContent!==x.answer){content.querySelector(".hint").textContent=x.hint;return;}
    linked[id]=true;persist();refresh();
    const wire=byId("ink-"+id);wire.classList.remove("draw");requestAnimationFrame(()=>wire.classList.add("draw"));
    showProof(id);
  };
}
for(const id of ["log","plan"])byId("open-"+id).onclick=()=>showExhibit(id);
byId("transcript").onclick=()=>{openSheet('<p class="eyebrow">Voicemail / 02:17 AM</p>'+sheetTitle("The incoming call")+'<blockquote>'+voicemailText+'</blockquote><button id="read-log-now" class="primary">Inspect the switchboard log →</button>');byId("read-log-now").onclick=()=>showExhibit("log");};
function audioUI(){
  const playing=!call.paused&&!call.ended;
  byId("pick-up").textContent=playing?"Ⅱ Pause the call":call.ended?"▶ Replay the call":call.currentTime>0?"▶ Resume the call":"▶ Pick up the receiver";
  byId("receiver").setAttribute("aria-label",playing?"Pause the incoming voicemail":"Play the incoming voicemail");
  byId("play-ending").textContent=!ending.paused?"Ⅱ Pause reconstruction":ending.ended?"▶ Replay reconstruction":"▶ Listen to the case";
}
async function toggleAudio(target,other){
  if(!target.paused){target.pause();return;}
  other.pause();
  try{await target.play();}
  catch{if(target===call){byId("call-status").textContent="Audio unavailable. Read the transcript below the receiver.";}else{byId("ending").querySelector("details").open=true;}}
}
for(const player of [call,ending])for(const ev of ["play","pause","ended"])player.addEventListener(ev,audioUI);
call.addEventListener("play",()=>{byId("call-status").textContent="Playing · Night desk answering machine";});
call.addEventListener("pause",()=>{byId("call-status").textContent=call.ended?"Message ends · 02:17 AM":"Message paused · 02:17 AM";});
call.addEventListener("ended",()=>{byId("call-status").textContent="Message ends · 02:17 AM";});
byId("pick-up").onclick=byId("receiver").onclick=()=>toggleAudio(call,ending);
byId("play-ending").onclick=()=>toggleAudio(ending,call);
byId("reset").onclick=()=>{for(const a of [call,ending]){a.pause();a.currentTime=0;}linked={log:false,plan:false};persist();refresh();audioUI();byId("call-status").textContent="Incoming message · 02:17 AM";byId("pick-up").focus();};
// Pull a physical pin to compare records. Tapping the paper is the keyboard and touch equivalent.
let dragOrigin=null;
for (const name of ["log","plan"]) {
  const handle=byId(name+"-pin");
  handle.addEventListener("pointerdown",event=>{
    if(event.button!==0||!event.isPrimary)return;
    const anchor=pin(name+"-pin"),board=byId("case"),loose=byId("loose-thread");
    const origin={x:event.clientX,y:event.clientY};
    let moved=false;
    handle.setPointerCapture(event.pointerId);
    function move(e){
      if(e.pointerId!==event.pointerId)return;
      if(!moved&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<6)return;
      moved=true;board.classList.add("pulling");loose.removeAttribute("hidden");
      const box=board.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
      loose.setAttribute("d",`M${anchor.x} ${anchor.y} Q${(anchor.x+x)/2} ${(anchor.y+y)/2+20} ${x} ${y}`);
    }
    function finish(e){
      if(e.pointerId!==event.pointerId)return;
      handle.removeEventListener("pointermove",move);
      handle.removeEventListener("pointerup",finish);handle.removeEventListener("pointercancel",finish);
      if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);
      board.classList.remove("pulling");loose.setAttribute("hidden","");
      if(!moved)return;
      dragOrigin=handle.closest("button");
      setTimeout(()=>{dragOrigin=null;},0);
      if(e.type==="pointercancel")return;
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest("button")?.id;
      if(name==="log"&&target==="receiver")showExhibit("log");
      else if((name==="plan"&&target==="open-log")||(name==="log"&&target==="open-plan"))showExhibit("plan");
      else byId("instruction").textContent="Connect the switchboard log to the receiver, or the floor plan to the log.";
    }
    handle.addEventListener("pointermove",move);handle.addEventListener("pointerup",finish);handle.addEventListener("pointercancel",finish);
  });
}
byId("case").addEventListener("click",event=>{if(dragOrigin && event.detail>0 && event.target.closest("button")===dragOrigin){event.preventDefault();event.stopPropagation();}},true);
new ResizeObserver(drawPaths).observe(byId("case"));document.fonts.ready.then(drawPaths);window.addEventListener("resize",drawPaths);
refresh();
