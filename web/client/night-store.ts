export interface NightSource {
  title: string;
  url: string;
  boardNote?: { subject: string; detail: string };
}
export interface ArchivePhoto {id:string; title:string; creator:string; page:string; license:string; licenseUrl:string; caption:string; src:string}
export interface SpeechTurn {role:"host"|"partner";text:string}
export interface BoardPin {
  kind: string;
  title: string;
  detail: string;
  image?: string;
  sources?: NightSource[];
}
export interface BoardThread { title: string; detail: string; sources?: NightSource[] }
export interface BoardTrail { title: string; pins: string[]; threads: BoardThread[] }
export interface PodcastBoard { pins: Record<string, BoardPin>; trails: BoardTrail[] }
export interface NightEpisode {
  /** Sessions from before bilingual narration were English. */
  language?: "ru"|"en";
  id: string;
  title: string;
  label: string;
  text: string;
  voice: string;
  art: string;
  origin: string;
  sources: NightSource[];
  topics?: string[];
  turns?: SpeechTurn[];
  description?:string;
  photos?:ArchivePhoto[];
  kind?: "podcast" | "story";
  board?: PodcastBoard;
  studioStyle?: "night" | "documentary" | "evidence";
  created: number;
}
let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("217-private-nights", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("episodes", { keyPath: "id" });
        request.result.createObjectStore("recordings");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  return connection;
}
async function get<T>(store: string, id?: string): Promise<T> {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store);
    const object = tx.objectStore(store);
    const query = id === undefined ? object.getAll() : object.get(id);
    query.onsuccess = () => resolve(query.result);
    query.onerror = () => reject(query.error);
  });
}
async function put(store: string, value: NightEpisode | Blob, id?: string) {
  const db = await database();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).put(value, id);
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error);
  });
}
export const episode = (id: string) =>
  get<NightEpisode | undefined>("episodes", id);
export const recording = (id: string) =>
  get<Blob | undefined>("recordings", id);
export const saveEpisode = (e: NightEpisode) => put("episodes", e);
export const saveRecording = (id: string, b: Blob) => put("recordings", b, id);
export async function nights() {
  return (await get<NightEpisode[]>("episodes")).sort(
    (a, b) => b.created - a.created,
  );
}
export async function recordedIds():Promise<Set<string>> {
  const db=await database();
  return new Promise((ok,fail)=>{const request=db.transaction("recordings").objectStore("recordings").getAllKeys();
    request.onsuccess=()=>ok(new Set(request.result.map(String)));request.onerror=()=>fail(request.error);});
}
