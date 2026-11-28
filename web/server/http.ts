import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type DB,
  type Row,
  rows,
  one,
  Problem,
  check,
  stages,
  topics,
} from "./db.ts";
import {
  publicCase,
  publicCases,
  createCase,
  changeCase,
  workingCopy,
  suggestions,
  source,
} from "./editorial.ts";
import {photoSearch,photoCredits,reviewList,reviewPhoto,photoPreview} from "./photos.ts";
import { speechProvider, stripeNotification, studioRequest } from "./production.ts";
import { abilities, generateNight, speakNight } from "./night.ts";
import { importFeeds, manualSource } from "./importer.ts";
const webRoot = fileURLToPath(new URL("../public/", import.meta.url));
const digest = (s: string) => createHash("sha256").update(s).digest();
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
function issue(db: DB) {
  const published = new Map(publicCases(db).map((c) => [c.id, c]));
  const entries = rows(
    db,
    "SELECT * FROM weekly_events ORDER BY week DESC,included_at DESC,event_id",
  ).flatMap((w) => {
    const c = published.get(w.case_id),
      e = c?.events.find((event: Row) => event.id === w.event_id);
    if (!c || !e?.sources?.length || c.demo) return [];
    return [
      {
        week: w.week,
        case_id: c.id,
        caseTitle: c.title,
        demo: 0,
        headline: e.title,
        summary: e.detail,
        evidence: e.sources
          .map((s: Row) => s.publisher)
          .filter((v: string, i: number, a: string[]) => a.indexOf(v) === i)
          .join(", "),
        unknowns: c.unknowns,
        date: e.date,
        stage: e.stage,
        source: e.sources[0],
      },
    ];
  });
  if (entries.length) {
    const week = entries[0].week;
    return {
      id: week,
      date: week,
      title: "Week of " + week,
      demo: false,
      entries: entries.filter((e) => e.week === week),
    };
  }
  const sample = one(db, "SELECT * FROM issues ORDER BY date DESC LIMIT 1");
  if (!sample) return null;
  sample.demo = true;
  sample.entries = JSON.parse(sample.entries).flatMap((e: Row) => {
    const c = published.get(e.case_id);
    const event = c?.events.find(
      (v: Row) =>
        v.id === e.event_id || (v.date === e.date && v.title === e.headline),
    );
    return c?.demo && event?.sources.length
      ? [{ ...e, caseTitle: c.title, demo: 1, source: event.sources[0] }]
      : [];
  });
  return sample;
}
async function body(req: IncomingMessage) {
  check(
    req.headers["content-type"]?.split(";")[0] === "application/json",
    "Send JSON.",
    415,
  );
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    check(bytes <= 48000, "Form is too large.", 413);
    chunks.push(chunk);
  }
  let obj;
  try {
    obj = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new Problem(400, "Invalid JSON.");
  }
  check(obj && typeof obj === "object" && !Array.isArray(obj), "Invalid form.");
  return obj as Row;
}
export function app(db: DB, password: string) {
  const sessions = new Map<string, number>(),
    attempts = new Map<string, number[]>();
  const matchCookie = (req: IncomingMessage) =>
    req.headers.cookie?.match(
      /(?:^|;\s*)nr_session=([0-9a-f]{64})(?:;|$)/,
    )?.[1] || "";
  let importing = false;
  return createServer(async (req, res) => {
    const send = (status: number, data: unknown) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(data));
    };
    try {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
      );
      const host = req.headers.host || "";
      check(
        /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host),
        "Local access only.",
        403,
      );
      const path = new URL(req.url || "/", "http://" + host).pathname,
        method = req.method;
      check(method === "GET" || method === "POST", "Method unavailable.", 405);
      if (path === "/api/studio/stripe-webhook" && method === "POST") {
        await stripeNotification(db,req);
        return send(200,{received:true});
      }
      if (method === "POST")
        check(
          req.headers.origin === "http://" + host,
          "Same-origin request required.",
          403,
        );
      if (path.startsWith("/api/studio/") && method === "POST") {
        const result=await studioRequest(db,req,res,path.slice("/api/studio/".length),await body(req),host);
        if ("bytes" in result && result.bytes) {
          res.writeHead(200,{"Content-Type":result.mime!, "Content-Length":result.bytes.length});
          return res.end(result.bytes);
        }
        return send(200,result);
      }
      if(path==="/api/photos/search" && method==="POST"){
        const b=await body(req);return send(200,await photoSearch(db,b.q,b.live===true));
      }
      if(path==="/api/photos/credits" && method==="GET")return send(200,photoCredits());
      if(path.startsWith("/api/photos/image/") && method==="GET"){
        const photo=one(db,"SELECT image,mime FROM photo_reviews WHERE id=? AND state='approved'",path.split("/").pop()!);
        check(photo,"Photo unavailable.",404);res.writeHead(200,{"Content-Type":photo.mime});return res.end(Buffer.from(photo.image));
      }
      if (path === "/api/night/sponsor" && method==="GET") {
        const name=process.env.NIGHT_SPONSOR_NAME?.trim(), url=process.env.NIGHT_SPONSOR_URL?.trim();
        return send(200,name && url && /^https:\/\//.test(url)?{name,url}:null);
      }
      if (path === "/api/night/abilities" && method === "GET") return send(200,{...await abilities(),narrator:speechProvider()});
      if (method === "POST" && (path === "/api/night/write" || path === "/api/night/speak")) {
        const data=await body(req);
        const controller=new AbortController();
        res.once("close",()=>{ if(!res.writableEnded)controller.abort(); });
        if(path.endsWith("/write")) {
          if(data.language !== undefined && data.language !== "en") return send(400,{error:"New episodes are available in English."});
          return send(200,await generateNight(data,controller.signal));
        }
        const wav=await speakNight(data,controller.signal);
        res.writeHead(200,{"Content-Type":"audio/wav","Content-Length":wav.length});
        return res.end(wav);
      }
      if (path === "/api/login" && method === "POST") {
        const ip = req.socket.remoteAddress || "local",
          recent = (attempts.get(ip) || []).filter(
            (t) => Date.now() - t < 600000,
          );
        check(
          recent.length < 10,
          "Too many attempts. Try again in ten minutes.",
          429,
        );
        const b = await body(req);
        if (
          !timingSafeEqual(digest(String(b.password || "")), digest(password))
        ) {
          attempts.set(ip, [...recent, Date.now()]);
          throw new Problem(401, "Incorrect editor password.");
        }
        attempts.delete(ip);
        for (const [s, exp] of sessions)
          if (exp <= Date.now()) sessions.delete(s);
        const token = randomBytes(32).toString("hex");
        sessions.set(token, Date.now() + 8 * 3600000);
        res.setHeader(
          "Set-Cookie",
          "nr_session=" +
            token +
            "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800",
        );
        return send(200, { ok: true });
      }
      if (path.startsWith("/api/admin/")) {
        check(
          (sessions.get(matchCookie(req)) || 0) > Date.now(),
          "Editor sign-in required.",
          401,
        );
        if (method === "GET") {
          if(path.startsWith("/api/admin/photo-preview/")){
            const p=await photoPreview(db,path.split("/").pop()!);res.writeHead(200,{"Content-Type":p.mime});return res.end(p.bytes);
          }
          if (path === "/api/admin/desk")
            return send(200, {
              photographs:reviewList(db),
              workbook: rows(db, `SELECT channel, SUM(CASE WHEN resource='offer' THEN hits ELSE 0 END) AS offers, SUM(CASE WHEN resource='sample' THEN hits ELSE 0 END) AS samples FROM workbook_requests WHERE day >= date('now','-6 days') GROUP BY channel ORDER BY channel`),
              items: rows(
                db,
                "SELECT i.*,s.publisher,s.demo FROM source_items i JOIN sources s ON s.id=i.source_id ORDER BY i.imported_at DESC,i.id",
              ),
              cases: rows(
                db,
                "SELECT id,title,state,revision,demo,snapshot IS NOT NULL AS live FROM cases ORDER BY updated_at DESC",
              ),
              stages,
              topics,
            });
          if (path.startsWith("/api/admin/source/")) {
            const item = source(db, path.slice(18));
            return send(200, { item, matches: suggestions(db, item) });
          }
          if (path.startsWith("/api/admin/case/"))
            return send(200, workingCopy(db, path.slice(16)));
        } else {
          const b = await body(req);
          if(path==="/api/admin/photo-review"){await reviewPhoto(db,b.id,b.decision);return send(200,{ok:true});}
          if (path === "/api/admin/logout") {
            sessions.delete(matchCookie(req));
            res.setHeader(
              "Set-Cookie",
              "nr_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
            );
            return send(200, { ok: true });
          }
          if (path === "/api/admin/import") {
            check(
              b.mode === "live" || b.mode === "fixture",
              "Unknown import mode.",
            );
            check(!importing, "Import already running.", 409);
            importing = true;
            try {
              return send(200, await importFeeds(db, b.mode));
            } finally {
              importing = false;
            }
          }
          if (path === "/api/admin/source")
            return send(200, manualSource(db, b));
          if (path.startsWith("/api/admin/source/")) {
            const id = path.slice(18);
            source(db, id);
            check(
              typeof b.court === "string" &&
                b.court.length <= 160 &&
                typeof b.docket === "string" &&
                b.docket.length <= 100,
              "Invalid source reference.",
            );
            db.prepare(
              "UPDATE source_items SET court=?,docket=? WHERE id=?",
            ).run(b.court.trim(), b.docket.trim(), id);
            const item = source(db, id);
            return send(200, { item, matches: suggestions(db, item) });
          }
          if (path === "/api/admin/case") return send(201, createCase(db, b));
          if (path.startsWith("/api/admin/case/"))
            return send(200, changeCase(db, path.slice(16), b));
        }
        throw new Problem(404, "Editor route unavailable.");
      }
      check(method === "GET", "Unknown route.", 404);
      if (path === "/api/edition") {
        const stories = rows(
          db,
          "SELECT id,title,genre,label,art,deck,byline,paragraphs FROM stories ORDER BY rowid",
        ).map(({ paragraphs, ...s }) => {
          const body: string[] = JSON.parse(paragraphs);
          return {
            ...s,
            excerpt: body[0],
            minutes: Math.max(
              1,
              Math.ceil(body.join(" ").split(/\s+/).length / 180),
            ),
          };
        });
        const cases = publicCases(db).map(({ events, corrections, ...c }) => c);
        return send(200, { stories, cases, issue: issue(db), stages, topics });
      }
      if (path.startsWith("/api/case/"))
        return send(200, publicCase(db, path.slice(10)));
      if (path.startsWith("/api/story/")) {
        const s = one(db, "SELECT * FROM stories WHERE id=?", path.slice(11));
        check(s, "Story not found.", 404);
        s.paragraphs = JSON.parse(s.paragraphs);
        return send(200, s);
      }
      if (path.startsWith("/api/")) throw new Problem(404, "Unknown route.");
      if (path.startsWith("/demo-records/")) {
        const item = one(
          db,
          "SELECT i.* FROM source_items i JOIN sources s ON s.id=i.source_id WHERE url=? AND s.demo=1",
          path,
        );
        const visible =
          (sessions.get(matchCookie(req)) || 0) > Date.now() ||
          publicCases(db).some((c) =>
            c.events.some((e: Row) =>
              e.sources.some((s: Row) => s.url === path),
            ),
          );
        check(item && visible, "Record unavailable.", 404);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return res.end(
          '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Demo record | 2:17</title><link rel="stylesheet" href="/style.css"><main class="record"><a href="/cases">2:17 / Case Files</a><p class="tag">DEMO / FICTIONAL</p><h1>' +
            esc(item.title) +
            "</h1><p>" +
            esc(item.fixture_text || "Original synthetic training record.") +
            '</p><p class="muted">2:17 fixture archive · ' +
            esc(item.published_at?.slice(0, 10) || "Undated") +
            "</p></main></html>",
        );
      }
      if (path.startsWith("/case/")) publicCase(db, path.slice(6));
      await serve(path, res, req.headers.range);
      if (path === "/workbook" || path === "/samples/case-file-workbook.pdf") {
        const via = new URL(req.url || "/", "http://" + host).searchParams.get("via") || "";
        const channel = ["tonight", "brief", "case", "newsletter", "club", "social"].includes(via) ? via : "direct";
        db.prepare(`INSERT INTO workbook_requests(day,channel,resource,hits) VALUES(date('now'),?,?,1)
          ON CONFLICT(day,channel,resource) DO UPDATE SET hits=hits+1`)
          .run(channel, path === "/workbook" ? "offer" : "sample");
      }
    } catch (e) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (!(e instanceof Problem)) console.error(e);
      send(e instanceof Problem ? e.status : 500, {
        error:
          e instanceof Problem
            ? e.message
            : "The desk could not complete this request.",
      });
    }
  });
}
async function serve(path: string, res: ServerResponse, range?: string) {
  const mime: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css",
    ".js": "text/javascript",
    ".wav": "audio/wav",
    ".pdf": "application/pdf",
    ".webp": "image/webp",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
  };
  const page =
    /^\/(?:|mysteries|archive|fiction|cases|brief|saved|collection|workbook|admin|studio\/(?:horror|podcast|minutes)|desk(?:\/[\w-]+)?|listen\/[\w-]+|story\/[\w-]+|case\/[\w-]+)$/.test(
      path,
    );
  const file = resolve(webRoot, page ? "index.html" : "." + path);
  check(file.startsWith(resolve(webRoot) + sep), "Unknown resource.", 404);
  const type = mime[extname(file)];
  check(type, "Unknown resource.", 404);
  try {
    check((await stat(file)).isFile(), "Unknown resource.", 404);
    const data = await readFile(file);
    if (type.startsWith("audio/")) {
      res.setHeader("Accept-Ranges","bytes");
      const match=range?.match(/^bytes=(\d*)-(\d*)$/);
      if(match && (match[1] || match[2])) {
        const start=match[1]?Number(match[1]):Math.max(0,data.length-Number(match[2]));
        const end=match[1] && match[2]?Math.min(Number(match[2]),data.length-1):data.length-1;
        if(start>end){res.writeHead(416,{"Content-Range":"bytes */"+data.length});res.end();return;}
        res.writeHead(206,{"Content-Type":type,"Content-Range":"bytes "+start+"-"+end+"/"+data.length,"Content-Length":end-start+1});
        res.end(data.subarray(start,end+1));return;
      }
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length":data.length });
    res.end(data);
  } catch {
    throw new Problem(404, "Resource unavailable.");
  }
}
