import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
export type Row = Record<string, any>;
export type DB = DatabaseSync;
export const directory = resolve(process.env.NIGHT_READER_DATA || ".state");
export const now = () => new Date().toISOString();
export const uid = () => randomUUID();
export function one(
  db: DB,
  sql: string,
  ...args: SQLInputValue[]
): Row | undefined {
  return db.prepare(sql).get(...args);
}
export function rows(db: DB, sql: string, ...args: SQLInputValue[]): Row[] {
  return db.prepare(sql).all(...args);
}
export class Problem extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function check(ok: unknown, message: string, status = 400): asserts ok {
  if (!ok) throw new Problem(status, message);
}
export function transaction<T>(db: DB, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
export function database(file?: string): DB {
  if (!file) mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(
    file || resolve(directory, "night-reader.sqlite"),
  );
  db.exec(
    "PRAGMA busy_timeout=8000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;",
  );
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  transaction(db, () => {
    const cols = rows(db, "PRAGMA table_info(case_events)").map((c) => c.name);
    if (!cols.includes("person"))
      db.exec(
        "ALTER TABLE case_events ADD COLUMN person TEXT NOT NULL DEFAULT ''",
      );
    if (!cols.includes("reference"))
      db.exec(
        "ALTER TABLE case_events ADD COLUMN reference TEXT NOT NULL DEFAULT ''",
      );
    db.exec(
      "CREATE INDEX IF NOT EXISTS by_person ON case_events(case_id,person,date,stage)",
    );
    if (
      !rows(db, "PRAGMA table_info(source_items)").some(
        (c) => c.name === "original_url",
      )
    )
      db.exec("ALTER TABLE source_items ADD COLUMN original_url TEXT");
    db.exec(
      "UPDATE source_items SET original_url=url WHERE original_url IS NULL",
    );
  });
  return db;
}
export const stages = [
  "Investigation",
  "Charged",
  "Guilty plea",
  "Verdict",
  "Sentenced",
  "On appeal",
  "Dismissed",
  "Closed",
] as const;
export const topics = [
  "Art & heritage",
  "Financial crime",
  "Public records",
  "Environmental crime",
  "Theft",
] as const;
export function value(v: unknown, label: string, max = 1200): string {
  check(
    typeof v === "string" && v.trim().length > 0 && v.trim().length <= max,
    "Enter a valid " + label + ".",
  );
  return v.trim();
}
export const official = [
  {
    id: "fbi",
    name: "Federal Bureau of Investigation",
    url: "https://www.fbi.gov/feeds/national-press-releases/rss.xml",
    host: "www.fbi.gov",
  },
  {
    id: "usao",
    name: "U.S. Attorney’s Office, Southern District of New York",
    url: "https://www.justice.gov/feeds/justice-news.xml?component%5B1981%5D=1981&organization=186051&type%5Bpress_release%5D=press_release",
    host: "www.justice.gov",
  },
];
export function registerSources(db: DB) {
  const add = db.prepare(
    "INSERT OR IGNORE INTO sources(id,publisher,feed_url,demo) VALUES(?,?,?,?)",
  );
  for (const s of official) add.run(s.id, s.name, s.url, 0);
  add.run("courtlistener", "CourtListener", null, 0);
  add.run("demo", "2:17 fixture archive", null, 1);
}
