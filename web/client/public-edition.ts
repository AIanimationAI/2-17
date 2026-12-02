import type { ArchivePhoto, NightEpisode } from "./night-store.js";

export const hosted = document.documentElement.dataset.edition === "public";

export function itemUrl(section:"listen"|"desk", id:string, params:Record<string,string> = {}) {
  const search = new URLSearchParams(params);
  if (hosted) search.set("id",id);
  const path = hosted ? "/"+section : "/"+section+"/"+encodeURIComponent(id);
  return search.size ? path+"?"+search.toString() : path;
}

interface PublicFiles {
  routes: Record<string, unknown>;
  photos: ArchivePhoto[];
  matches: Record<string, ArchivePhoto[]>;
}
let pending: Promise<PublicFiles> | undefined;
function files() {
  return pending ??= fetch("/edition/catalog.json").then(async response => {
    if (!response.ok) throw Error("The public edition could not load. Please try again.");
    return await response.json() as PublicFiles;
  }).catch(e => { pending = undefined; throw e; });
}

export async function publicData<T>(url:string, input?:unknown):Promise<T> {
  const data = await files();
  if (url === "/api/photos/credits") return data.photos as T;
  if (url === "/api/night/abilities") return {model:false,voice:false,narrator:"device"} as T;
  if (url === "/api/photos/search") {
    const q = String((input as {q?:string})?.q || "").trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const photos = data.matches[q] || (words.length ? data.photos.filter(p =>
      words.every(w => [p.title,p.caption,p.creator].join(" ").toLowerCase().includes(w))) : []);
    return {status:"cached",photos:photos.slice(0,8)} as T;
  }
  if (Object.hasOwn(data.routes,url)) return data.routes[url] as T;
  throw Error("This item is unavailable in the public edition.");
}

export async function publicAudio(e:NightEpisode):Promise<Blob | undefined> {
  const key = JSON.stringify([e.voice, e.studioStyle || "", e.text]);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  const hash = [...digest].map(byte => byte.toString(16).padStart(2,"0")).join("");
  const response = await fetch("/edition/audio.json");
  if (!response.ok) throw Error("The recording list could not load.");
  const path = (await response.json())[hash];
  if (!path) return;
  const sound = await fetch(path);
  if (!sound.ok || !sound.headers.get("content-type")?.startsWith("audio/")) throw Error("The recording could not load. Check your connection.");
  return sound.blob();
}
