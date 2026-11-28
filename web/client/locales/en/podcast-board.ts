import { art, h, type Case } from "../../common.js";
import { type BoardPin, type BoardThread, type NightEpisode, type NightSource, type PodcastBoard } from "../../night-store.js";
import { rendleshamNotes, rendleshamSource } from "./episode-board.js";

type BoardInput = { dossier?: Case; catalogId?: string; cover?: string };


export function isPodcast(e: NightEpisode) {
  return e.kind ? e.kind === "podcast" : !/private (guided|horror) story/i.test(e.origin);
}

function short(text: string, limit = 62) {
  const flat = text.trim().replace(/\s+/g, " ");
  return flat.length <= limit ? flat : flat.slice(0, limit).replace(/\s+\S*$/, "") + "…";
}

function excerptLines(e: NightEpisode) {
  if (e.turns?.some(t => t.role === "partner"))
    return e.turns.filter(t => t.role === "partner").map(t => t.text);
  const lines = e.text.split(/\n+/).map(s => s.trim()).filter(s => s &&
    !/^(Tonight, a story from your reading desk\.|That is where we leave tonight's story\.|This is Two Seventeen\.|The case in this edition is |Open the evidence notebook\.)/.test(s));
  if (lines.length === 1 && typeof Intl.Segmenter === "function") {
    const split = new Intl.Segmenter(e.language || "en", {granularity:"sentence"});
    return Array.from(split.segment(lines[0]), s => s.segment.trim()).filter(Boolean);
  }
  return lines.length ? lines : [e.text];
}

export function assembleBoard(e: NightEpisode, input: BoardInput = {}): PodcastBoard {
  const board: PodcastBoard = { pins: {}, trails: [] };
  const pin = (id: string, data: BoardPin) => { board.pins[id] = data; return id; };
  const trail = (title: string, pins: string[], threads: BoardThread[]) => board.trails.push({title, pins, threads});
  const hub = pin("episode", {kind: e.label + (input.cover ? " · Personal cover" : " · Illustrated cover"), title: e.title, detail: e.description || input.dossier?.happened || e.origin,
    image: input.cover || art(e.art)});
  const clips = excerptLines(e);
  const photoThreads: BoardThread[] = [];
  const photos = (e.photos || []).map((p, i) => {
    const sources = [{title: p.creator + " · original photograph", url: p.page}, {title: p.license, url: p.licenseUrl}];
    photoThreads.push({title: "How the photograph fits", detail: "Filed with this episode for visual context. " + p.caption, sources});
    return pin("photo-" + i, {kind: "Context photograph", title: p.title, detail: p.caption, image: p.src, sources});
  });
  const isRendlesham = input.catalogId === "rendlesham-lights" || (!e.kind && e.label === "REAL CASE" &&
    e.title.includes("Rendlesham") && e.sources.some(s => s.url === rendleshamSource));
  if (isRendlesham) {
    const sources = e.sources.filter(s => s.url === rendleshamSource);
    const credits = {title: "Photograph credits", url: "/mysteries#credits"};
    const place = pin("forest", {kind:"Location photograph", title:"Rendlesham Forest", detail:rendleshamNotes.place.text, image:"/art/press/woods.webp", sources:[...sources, credits]});
    const lights = pin("lights", {kind:"Later trail sign", title:"Reported lights", detail:rendleshamNotes.lights.text, image:"/art/press/replica.webp", sources:[...sources, credits]});
    const report = pin("halt", {kind:"Archive reference", title:"Halt’s report", detail:rendleshamNotes.archive.text, sources});
    trail("From the forest to the report", [place, lights, report], [rendleshamNotes.investigation, rendleshamNotes.record].map(n => ({title:n.heading, detail:n.text, sources})));
  }
  if (input.cover) board.pins[hub].detail += " The cover photograph was supplied with your case.";
  else board.pins[hub].detail += " The episode cover is an editorial illustration.";

  const sourceId = (s: NightSource, i: number) => pin("source-" + i, {
    kind: e.label === "FICTION" || e.label === "FOLKLORE" ? "Original reading" :
      e.label.includes("DEMO") ? "Demo record" : "Source note",
    title: s.title, detail: s.title, sources: [s],
  });
  const refs = new Map(e.sources.map((s, i) => [s.url, sourceId(s, i)]));
  if (photos.length) {
    const pins = [photos[0], hub, ...photos.slice(1, 2)];
    const threads = photoThreads.slice(0, 2);
    if (photos.length === 1 && e.sources[0]) {
      const source = e.sources[0];
      pins.push(refs.get(source.url)!);
      threads.push({title:"Source for the episode", detail:source.boardNote?.detail || source.title, sources:[source]});
    }
    trail("Photographs in this file", pins, threads);
  }
  if (input.dossier) {
    for (const event of input.dossier.events.filter(ev => ev.sources.length)) {
      const sources = event.sources.map(s => ({title:s.publisher + " · " + s.title, url:s.url}));
      const ref = refs.get(sources[0].url);
      const id = pin("event-" + event.id, {kind: event.date + " · " + event.stage, title:event.title, detail:event.detail, sources});
      const threads: BoardThread[] = [{title:"On the case timeline", detail:event.detail, sources}];
      if (ref) threads.push({title:"Record for this event", detail:event.title + " is linked to " + sources[0].title + " in the dossier.", sources});
      trail(event.title, ref ? [hub, id, ref] : [hub, id], threads);
    }
  } else {
    for (let i = 0; i < e.sources.length; i++) {
      const s = e.sources[i];
      const detail = s.boardNote?.detail || "This is a reference listed with “" + e.title + "”. Open it to read the original.";
      const ref = refs.get(s.url)!;
      board.pins[ref].detail = detail;
      const evidence = {title:"Why this source is here", detail, sources:[s]};
      if (s.boardNote) {
        const subject = pin("subject-" + i, {kind:"In this case", title:s.boardNote.subject, detail, sources:[s]});
        trail(s.boardNote.subject, [hub, subject, ref], [{title:s.boardNote.subject, detail, sources:[s]}, evidence]);
      } else trail(s.title, [hub, ref], [evidence]);
    }
  }
  const excerpts = [clips[0], ...(clips.length > 1 ? [clips[clips.length - 1]] : [])].filter(Boolean);
  if (excerpts.length) {
    const ids = excerpts.map((clip, i) => pin("passage-" + i, {kind:"Transcript excerpt", title:short(clip), detail:clip}));
    const first = {title:"In the recording", detail:excerpts[0]};
    trail("Inside the recording", [hub, ...ids], ids.length === 2 ?
      [first, {title:"Later in the same recording", detail:excerpts[1]}] : [first]);
  }
  return board;
}

function sourceLinks(items: NightSource[] = []) {
  return items.filter(s => /^(https?:\/\/|\/(?:demo-records\/|story\/|mysteries#credits$))/i.test(s.url))
    .map(s => `<a href="${h(s.url)}" target="_blank" rel="noopener noreferrer">${h(s.title)}</a>`).join("");
}

export function savedBoardMarkup(board: PodcastBoard) {
  return `<details id="episode-board" class="episode-board personal-board" open><summary>Episode board</summary>
    <div class="file-felt">${board.trails.length > 1 ? `<label class="board-trail-picker">Follow a thread<select aria-label="Follow a thread">${board.trails.map((t, i) =>
      `<option value="${i}">${h(t.title)}</option>`).join("")}</select></label>` : ""}
      <p>Tap a card to inspect it, or a red knot to see what connects the cards.</p><div class="file-chain"></div>
    </div><div class="file-explanation" aria-live="polite" aria-atomic="true"></div>
    <a class="file-credits" href="/desk/profile#boards">My boards</a></details>`;
}

export function bindSavedBoard(root: HTMLElement, board: PodcastBoard) {
  const chain = root.querySelector<HTMLElement>(".file-chain")!;
  const panel = root.querySelector<HTMLElement>(".file-explanation")!;
  const picker = root.querySelector<HTMLSelectElement>("select");
  let chosen = board.trails[0];
  function inspect(button: HTMLButtonElement) {
    chain.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
    const data = button.dataset.pin !== undefined ? board.pins[button.dataset.pin] : chosen.threads[Number(button.dataset.thread)];
    const links = sourceLinks(data.sources);
    panel.innerHTML = `<h3>${h(data.title)}</h3><p>${h(data.detail)}</p>${links ? '<div class="file-actions">' + links + '</div>' : ""}`;
  }
  function show() {
    chosen = board.trails[Number(picker?.value || 0)];
    chain.classList.toggle("board-pair", chosen.pins.length === 2);
    chain.innerHTML = chosen.pins.map((id, i) => {
      const n = board.pins[id];
      const issuer = n.sources?.[0]?.title.split(" · ")[0];
      const previous = board.pins[chosen.pins[i - 1]];
      const thread = i ? `<button class="file-thread" data-thread="${i-1}" type="button" aria-label="Connection between ${h(previous.title)} and ${h(n.title)}"><i aria-hidden="true"></i></button>` : "";
      return thread + `<button class="file-pin" data-pin="${h(id)}" type="button">${n.image ?
        `<img src="${h(n.image)}" alt="">` : `<span class="board-paper-slip" aria-hidden="true">${issuer ? "<b>" + h(short(issuer, 32)) + "</b>" : ""}<i></i><i></i><i></i></span>`}
        <span><small>${h(n.kind)}</small><strong>${h(n.title)}</strong></span></button>`;
    }).join("");
    inspect(chain.querySelector<HTMLButtonElement>("button")!);
  }
  if (picker) picker.onchange = show;
  chain.onclick = ev => {
    const button = (ev.target as Element).closest<HTMLButtonElement>("button");
    if (button) inspect(button);
  };
  show();
}
