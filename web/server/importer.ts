import { readFile } from "node:fs/promises";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import {
  type DB,
  type Row,
  official,
  registerSources,
  now,
  uid,
  check,
  value,
  transaction,
} from "./db.ts";
type Feed = (typeof official)[number];
const textOf = (v: any): string =>
  typeof v === "string"
    ? v
    : typeof v?.["#text"] === "string"
      ? v["#text"]
      : "";
function officialLink(raw: string, id: string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return null;
    const h = u.hostname.replace(/^www\./, "");
    if (
      (id === "fbi" && h !== "fbi.gov") ||
      (id === "usao" &&
        (h !== "justice.gov" || !u.pathname.startsWith("/usao-sdny/"))) ||
      (id === "courtlistener" &&
        (h !== "courtlistener.com" ||
          !/^\/(docket|opinion|recap)\//.test(u.pathname)))
    )
      return null;
    u.hash = "";
    for (const k of [...u.searchParams.keys()])
      if (k.startsWith("utm_")) u.searchParams.delete(k);
    return u.href;
  } catch {
    return null;
  }
}
export function parseFeed(xml: string) {
  check(
    xml.length <= 3_000_000 &&
      !/<!DOCTYPE/i.test(xml) &&
      XMLValidator.validate(xml) === true,
    "Invalid feed XML.",
  );
  const doc = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    trimValues: true,
    removeNSPrefix: true,
  }).parse(xml);
  check(doc.rss?.channel || doc.feed, "Expected an RSS or Atom feed.");
  const entries = doc.rss?.channel?.item ?? doc.feed?.entry ?? [];
  return (Array.isArray(entries) ? entries : [entries]).map((e: Row) => {
    const links = Array.isArray(e.link) ? e.link : [e.link];
    const link = links.find(
      (l) =>
        typeof l === "string" || !l?.["@_rel"] || l["@_rel"] === "alternate",
    );
    return {
      title: textOf(e.title),
      url: typeof link === "string" ? link : link?.["@_href"] || "",
      key: textOf(e.guid) || textOf(e.id),
      date: textOf(e.pubDate) || textOf(e.published) || textOf(e.updated),
      court: textOf(e.court),
      docket: textOf(e.docket),
      fixture: textOf(e.fixture),
    };
  });
}
const insertSQL =
  "INSERT INTO source_items(id,source_id,external_id,url,title,published_at,imported_at,court,docket,fixture_text,original_url) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING";
function restrictedMetadata(text: string) {
  return /[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}[- .]\d{3}[- .]\d{4}\b|\b\d{1,6}\s+[\w ]{2,36}\s(?:street|avenue|boulevard|road)\b|\b(?:minor|juvenile|child victim|child abuse|child exploitation|underage)\b/i.test(
    text.replaceAll("-", " "),
  );
}
export function ingest(db: DB, id: string, xml: string, demo = false) {
  const entries = parseFeed(xml);
  const add = db.prepare(insertSQL);
  return transaction(db, () => {
    let added = 0,
      duplicate = 0,
      skipped = 0;
    for (const e of entries) {
      const url = demo
        ? /^\/demo-records\/[a-z0-9-]+$/.test(e.url)
          ? e.url
          : null
        : officialLink(e.url, id);
      if (!url || !e.title || restrictedMetadata(e.title + " " + url)) {
        skipped++;
        continue;
      }
      const time = Date.parse(e.date);
      const result = add.run(
        uid(),
        demo ? "demo" : id,
        e.key || url,
        url,
        e.title.slice(0, 500),
        Number.isNaN(time) ? null : new Date(time).toISOString(),
        now(),
        e.court,
        e.docket,
        demo ? e.fixture : null,
        e.url,
      );
      if (result.changes) added++;
      else duplicate++;
    }
    return { added, duplicate, skipped };
  });
}
async function download(feed: Feed) {
  let url = new URL(feed.url);
  const signal = AbortSignal.timeout(18000);
  for (let i = 0; i < 4; i++) {
    const response = await fetch(url, {
      redirect: "manual",
      signal,
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml",
        "User-Agent": "217stories/1.0 local editorial RSS reader",
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      check(location, "Missing redirect target.");
      await response.body?.cancel();
      url = new URL(location, url);
      check(
        url.origin === "https://" + feed.host,
        "Feed redirected outside its publisher.",
      );
      continue;
    }
    check(response.ok, "Publisher returned HTTP " + response.status + ".");
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of response.body as any) {
      bytes += chunk.length;
      check(bytes <= 3_000_000, "Feed exceeds the size limit.");
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new Error("Too many feed redirects.");
}
export async function importFeeds(
  db: DB,
  mode: "live" | "fixture",
  loader?: (f: Feed) => Promise<string>,
) {
  registerSources(db);
  return Promise.all(
    official.map(async (f) => {
      try {
        const xml = loader
          ? await loader(f)
          : mode === "fixture"
            ? await readFile(
                new URL("../fixtures/" + f.id + ".xml", import.meta.url),
                "utf8",
              )
            : await download(f);
        return {
          feed: f.id,
          ok: true,
          ...ingest(db, f.id, xml, mode === "fixture"),
        };
      } catch (e) {
        return {
          feed: f.id,
          ok: false,
          error: e instanceof Error ? e.message : "Feed unavailable",
        };
      }
    }),
  );
}
export function manualSource(db: DB, b: Row) {
  check(
    ["fbi", "usao", "courtlistener"].includes(b.source_id),
    "Choose an approved publisher.",
  );
  const url = officialLink(value(b.url, "source URL", 2000), b.source_id);
  check(
    url,
    "Use an HTTPS link from the selected publisher. For USAO, use the Southern District of New York.",
  );
  const date = value(b.published_at, "publication date", 10);
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date,
    "Choose a calendar date.",
  );
  check(
    !restrictedMetadata(String(b.title) + " " + url),
    "This source metadata is outside the editorial privacy scope.",
  );
  const result = db
    .prepare(insertSQL)
    .run(
      uid(),
      b.source_id,
      url,
      url,
      value(b.title, "source title", 500),
      date,
      now(),
      String(b.court || "").slice(0, 160),
      String(b.docket || "").slice(0, 100),
      null,
      b.url,
    );
  return { added: Number(result.changes) };
}
