import { language, tagFor } from "./language.js";
import { hosted, publicData } from "./public-edition.js";
export interface Story {
  id: string;
  title: string;
  label: string;
  genre: string;
  art: string;
  deck: string;
  byline: string;
  minutes: number;
  paragraphs: string[];
  excerpt?: string;
}
export interface Source {
  id: string;
  url: string;
  title: string;
  publisher: string;
  published_at: string;
  demo: number;
  external_id: string;
  status: string;
  docket: string;
  court: string;
  imported_at: string;
  fixture_text: string | null;
}
export interface CaseEvent {
  id: string;
  date: string;
  title: string;
  detail: string;
  stage: string;
  sources: Source[];
  person?: string;
  reference?: string;
}
export interface Correction {
  date: string;
  note: string;
  action: string;
}
export interface Case {
  id: string;
  title: string;
  demo: number;
  topic: string;
  court: string;
  docket: string;
  stage: string;
  happened: string;
  evidence: string;
  unknowns: string;
  updated_at: string;
  verified_at?: string;
  people?: { person: string; stage: string; date: string }[];
  events: CaseEvent[];
  corrections: Correction[];
  state: string;
  revision: number;
  live: number;
}
export interface Entry {
  case_id: string;
  caseTitle: string;
  headline: string;
  summary: string;
  evidence: string;
  unknowns: string;
  date: string;
  stage: string;
  demo: number;
  source: Source;
}
export interface Issue {
  id: string;
  date: string;
  title: string;
  entries: Entry[];
  demo?: boolean;
}
export interface Edition {
  stories: Story[];
  cases: Case[];
  issue: Issue | null;
  topics: string[];
  stages: string[];
}
export const locale = language;
const messages = {
  en: {
    tonight: "Tonight",
    fiction: "Fiction",
    cases: "Case Files",
    brief: "Weekly Brief",
    saved: "Reading list",
    bookmark: "Save",
    unsave: "Saved",
    follow: "Follow case",
    unfollow: "Following",
    error: "This page could not be opened.",
    retry: "Try again",
    demo: "DEMO / FICTIONAL",
    real: "REAL CASE",
    what: "What happened",
    evidence: "What confirms it",
    unknowns: "What remains open",
    empty: "Nothing here yet",
    edition: "Night edition",
    reader: "2:17",
    desk: "Editor desk",
  },
};
export const t = messages.en;
export const h = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const pathFor = (base: string, id: string) =>
  "/" + base + "/" + encodeURIComponent(id);
export const date = (v: string, short = false) =>
  new Intl.DateTimeFormat(tagFor(language), {
    month: short ? "short" : "long",
    day: "numeric",
    ...(short ? {} : { year: "numeric" as const }),
    timeZone: "UTC",
  }).format(new Date(v));
export const main = document.querySelector<HTMLElement>("#main")!;
export const label = (c: { demo: number }) => (c.demo ? t.demo : t.real);
const covers: Record<string, string> = {
  blackwater: "room-lighthouse",
  platform: "field-platform",
  hotel: "field-hotel",
  archive: "field-ledger",
  sleeper: "room-cabin",
  telephone: "room-phone",
  ledger: "field-ledger",
};
export const art = (name: string) => "/art/" + (covers[name] || covers.archive) + ".webp";
const paths: Record<string, string> = {
  play: '<path d="m8 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M6 4h4v16H6zm8 0h4v16h-4z" fill="currentColor" stroke="none"/>',
  arrow: '<path d="M4 12h15m-7-7 7 7-7 7"/>',
  shuffle: '<path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 5-5m2-3c2-3 3-4 5-4h3m-3-3 3 3-3 3"/>',
  flag: '<path d="M5 21V4c4-3 9 3 14 0v9c-5 3-10-3-14 0"/>',
  return: '<path d="M19 5v5a4 4 0 0 1-4 4H5m5-5-5 5 5 5"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  book: '<path d="M3 4c3-1 6-.5 9 2 3-2.5 6-3 9-2v15c-3-1-6-.5-9 2-3-2.5-6-3-9-2zM12 6v15"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  moon: '<path d="M20.5 14a8.6 8.6 0 0 1-10.6-11 9 9 0 1 0 10.6 11Z"/>',
  news: '<path d="M4 4h15v16H6a2 2 0 0 1-2-2zM7 8h9M7 12h4m2 0h3m-9 4h9"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  file: '<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  link: '<path d="M10 7H4v13h13v-6m-5-11h9v9m0-9L10 14"/>',
  star: '<path d="m12 1 2.3 8.7L23 12l-8.7 2.3L12 23l-2.3-8.7L1 12l8.7-2.3z"/>',
  layers: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  bell: '<path d="M4 17h16l-2-4v-3a6 6 0 0 0-12 0v3zM10 20q2 2 4 0"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};
export function icon(name: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || "") +
    "</svg>"
  );
}
export class HttpError extends Error {
  status: number;
  constructor(s: number, m: string) {
    super(m);
    this.status = s;
  }
}
export async function api<T>(url: string, b?: unknown): Promise<T> {
  if (hosted) return publicData<T>(url, b);
  const res = await fetch(
    url,
    b === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(b),
        },
  );
  const data = await res.json();
  if (!res.ok) throw new HttpError(res.status, data.error || t.error);
  return data;
}
export function read<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("nr.v1." + key) || "null") ?? fallback
    );
  } catch {
    return fallback;
  }
}
export function write(key: string, v: unknown) {
  try {
    localStorage.setItem("nr.v1." + key, JSON.stringify(v));
  } catch {
    announce("Browser storage is unavailable.");
  }
}
export function has(key: string, id: string) {
  return read<string[]>(key, []).includes(id);
}
export function toggle(key: string, id: string) {
  const list = read<string[]>(key, []);
  write(key, list.includes(id) ? list.filter((i) => i !== id) : [...list, id]);
}
export function announce(s: string) {
  const el = document.getElementById("announce");
  if (el) el.textContent = s;
}
export function tag(text: string, kind = "") {
  return '<span class="tag ' + kind + '">' + h(text) + "</span>";
}
export function empty(title: string, body: string) {
  return (
    '<div class="empty">' +
    icon("book") +
    "<h3>" +
    h(title) +
    "</h3><p>" +
    h(body) +
    "</p></div>"
  );
}
export const back = (url: string, name: string) =>
  '<a class="back" href="' + url + '">' + icon("chevron") + h(name) + "</a>";
export const opts = (choices: string[], selected = "") =>
  choices
    .map(
      (s) =>
        "<option " +
        (s === selected ? "selected" : "") +
        ">" +
        h(s) +
        "</option>",
    )
    .join("");
export function shell() {
  document.getElementById("mast")!.classList.add("room-header");
  const p = location.pathname;
  const archiveSections = ["/archive", "/fiction", "/cases", "/brief", "/collection", "/workbook"];
  const section = archiveSections.includes(p) || p.startsWith("/story/") || p.startsWith("/case/")
    ? "/archive"
    : p.startsWith("/studio/") || p.startsWith("/listen/") ? "/" : p;

  const nav = [["/", t.tonight], ["/archive", "Archive"]].map(([url, name]) => {
    const current = section === url ? ` aria-current="${p === url ? "page" : "location"}"` : "";
    return `<a href="${url}"${current}>${h(name)}</a>`;
  }).join("");
  const last = read<{ id: string; title: string; art: string } | null>(
    "last-story",
    null,
  );
  const resume = last && p !== pathFor("story",last.id)
    ? '<a class="footer-resume" href="'+pathFor("story",last.id)+'">Continue reading · '+h(last.title)+'</a>'
    : "";
  document.getElementById("mast")!.innerHTML =
     `<div class="frame header-inside">
        <a class="room-brand" href="/" aria-label="2:17 home"><img class="studio-wordmark" src="/217-logo.svg" width="88" height="42" alt=""></a>
        <nav aria-label="Edition sections">${nav}</nav>
        <a class="saves-link" href="/desk"${p === "/desk" ? ' aria-current="page"' : p.startsWith("/desk/") ? ' aria-current="location"' : ""}>${icon("bookmark")}My desk</a>
      </div>`;
  document.getElementById("foot")!.innerHTML =
    '<div class="gallery-foot">'+resume+(hosted ? '' : '<a href="/admin">'+icon("lock")+' Editor desk</a>')+'</div><span id="announce" role="status" class="sr"></span>';
}
export function title(v: string) {
  document.title = v + " · 2:17";
}
