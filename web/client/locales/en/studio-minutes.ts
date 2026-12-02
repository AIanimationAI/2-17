import { itemUrl } from "../../public-edition.js";
import {api, h, main, title} from "../../common.js";

type Pack = {minutes:number; cents:number};
type Wallet = {minutes:number; trial_used:number; provider:string; narrator:string; packs:Pack[]; pending:string[]};
type Order = Pack & {id:string; status:string; provider:string; balance:number};
const money = (cents:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);

export async function minuteDesk() {
  title("Studio minutes");
  main.className="studio-page";
  const params=new URLSearchParams(location.search);
  const episode=params.get("episode") || "";
  const back=/^[\w-]{1,80}$/.test(episode) ? itemUrl("listen",episode) : "/studio/podcast";
  const wallet=await api<Wallet>("/api/studio/wallet",{});
  const current=params.get("order");
  const order=current ? await api<Order>("/api/studio/order",{id:current}) : undefined;
  const balance=order?.balance ?? wallet.minutes;
  main.innerHTML=`<section class="studio-wrap money-desk"><a class="back" href="${back}">${episode?"Back to episode":"Back to studio"}</a>
    <h1>Studio minutes</h1><p class="balance"><strong>${balance}</strong> minutes available</p>
    <p>${wallet.trial_used ? "Replay your recordings for free." : "Your first personal recording is free."} Each new recording has a fixed quote based on the script and pace.</p>
    <small>${wallet.provider==="simulator"?"Local checkout simulation · no card or charge":"Stripe test checkout · test cards only"}</small>
    <div id="order-panel">${order ? order.status==="pending" && order.provider==="simulator" ?
      `<h2>Confirm test purchase</h2><p>${order.minutes} minutes · ${money(order.cents)}</p><div class="actions"><button class="ink-action" data-decision="confirm">Confirm test purchase</button><button class="soft-button" data-decision="cancel">Cancel</button></div>` :
      `<p role="status">${order.status==="paid"?"Purchase complete. Your minutes are ready.":order.status==="pending"?"Awaiting test payment.":"Order closed."}</p><a class="section-link" href="${back}">${episode?"Return to recording":"Open studio"}</a>` : ""}</div>
    ${order?.status==="pending"&&order.provider==="simulator"?"":`<h2>Add minutes</h2><div class="minute-packs">${wallet.packs.map(p=>`<button class="soft-button" data-pack="${p.minutes}"><strong>${p.minutes} minutes</strong> &nbsp; ${money(p.cents)}</button>`).join("")}</div>`}
    <p>Balance and recordings belong to this browser. Clearing site data can remove access.</p>
    ${!current&&wallet.pending.length?`<h2>Pending orders</h2>${wallet.pending.map(id=>`<a class="section-link" href="/studio/minutes?order=${encodeURIComponent(id)}">Review order ${h(id.slice(0,8))}</a>`).join(" ")}`:""}
    <p id="payment-result" role="status"></p></section>`;
  main.querySelectorAll<HTMLButtonElement>("[data-pack],[data-decision]").forEach(button=>button.onclick=async()=>{
    const buttons=main.querySelectorAll<HTMLButtonElement>("[data-pack],[data-decision]");
    buttons.forEach(b=>b.disabled=true);
    try{
      if(button.dataset.pack){
        const result=await api<{url:string}>("/api/studio/checkout",{minutes:Number(button.dataset.pack),episode});
        location.assign(result.url);
      }else{
        await api("/api/studio/order",{id:current,decision:button.dataset.decision});await minuteDesk();
      }
    }catch(err){main.querySelector("#payment-result")!.textContent=(err as Error).message;buttons.forEach(b=>b.disabled=false);}
  });
}
