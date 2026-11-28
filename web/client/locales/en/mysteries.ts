import { episodeBoard, bindEpisodeBoard } from "./episode-board.js";
import {h,main,title,api,type Edition} from "../../common.js";
import {mysteryFiles} from "./mystery-files.js";
import type {ArchivePhoto} from "../../night-store.js";
export async function mysteries(){
  title("Mysteries");main.className="studio-page";
  const [edition,photos]=await Promise.all([api<Edition>("/api/edition"),api<ArchivePhoto[]>("/api/photos/credits")]);
  const legends=edition.stories.filter(s=>s.label==="FOLKLORE");
  main.innerHTML=`<section class="studio-wrap mystery-room"><header><img src="/art/press/woods.webp" alt="Rendlesham Forest today"><div><h1>Mysteries</h1><p>Lights in the sky. Voices after midnight. Follow a file or listen to a legend.</p></div></header>
    <form class="mystery-search" action="/studio/podcast"><label for="mystery-term">Find a subject or place</label><input id="mystery-term" name="q" type="search" placeholder="Try UFO, Suffolk or folklore"><button class="soft-button">Search</button></form>
    <section class="mystery-listen" id="rendlesham-board"><small>FREE EPISODE · REAL CASE</small><h2>One sheet from Rendlesham Forest</h2><audio controls preload="metadata" aria-label="Play the Rendlesham conversation" src="/samples/rendlesham-conversation.wav"></audio><a href="/samples/rendlesham-case-file.html" download>Download illustrated dossier</a>${episodeBoard(location.hash==="#rendlesham-board")}</section>
    <h2>UFO field recordings</h2>${mysteryFiles.map(m=>`<a class="mystery-row" href="/studio/podcast?source=${m.id}"><small>REAL CASE · ${h(m.place)}</small><strong>${h(m.title)}</strong><span>${h(m.status)}</span></a>`).join("")}
    <h2>Ghosts & folklore</h2>${legends.map(s=>`<a class="mystery-row" href="/studio/podcast?source=story:${h(s.id)}"><small>FOLKLORE · original urban legend</small><strong>${h(s.title)}</strong></a>`).join("")}
    <a class="mystery-row" href="/studio/horror"><small>FICTION</small><strong>Create a ghost story</strong></a>
    <details id="credits" class="export-box" ${location.hash==="#credits"?"open":""}><summary>Photograph credits</summary>${photos.map(p=>`<p>${h(p.caption)} <a href="${h(p.page)}">${h(p.title)} · ${h(p.creator)}</a> · <a href="${h(p.licenseUrl)}">${h(p.license)}</a>.</p>`).join("")}<p>Images are resized. The board uses cropped, toned prints. Location pictures and staged scenes are contextual illustrations. The alien photo booth portrait, rail ticket, folded note and chalk lettering are fictional studio props created with ImageGen.</p></details></section>`;
  const release = main.querySelector<HTMLElement>(".mystery-listen")!;
  bindEpisodeBoard(release.querySelector<HTMLElement>(".episode-board")!,release.querySelector("audio")!);
  if (location.hash==="#rendlesham-board") release.scrollIntoView();
  if(location.hash==="#credits")document.querySelector("#credits")?.scrollIntoView();
}
