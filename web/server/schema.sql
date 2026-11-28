CREATE TABLE IF NOT EXISTS sources(
 id TEXT PRIMARY KEY, publisher TEXT NOT NULL, feed_url TEXT, demo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS source_items(
 id TEXT PRIMARY KEY, source_id TEXT NOT NULL REFERENCES sources(id), external_id TEXT NOT NULL,
 url TEXT NOT NULL UNIQUE, title TEXT NOT NULL, published_at TEXT, imported_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'queued', court TEXT NOT NULL DEFAULT '', docket TEXT NOT NULL DEFAULT '',
 fixture_text TEXT, UNIQUE(source_id, external_id));
CREATE TABLE IF NOT EXISTS cases(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, demo INTEGER NOT NULL, locale TEXT NOT NULL DEFAULT 'en',
 court TEXT NOT NULL, docket TEXT NOT NULL, topic TEXT NOT NULL, stage TEXT NOT NULL,
 happened TEXT NOT NULL, evidence TEXT NOT NULL, unknowns TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'draft',
 revision INTEGER NOT NULL DEFAULT 1, snapshot TEXT, updated_at TEXT NOT NULL, art TEXT NOT NULL DEFAULT 'archive');
CREATE TABLE IF NOT EXISTS case_events(
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id), date TEXT NOT NULL, title TEXT NOT NULL,
 detail TEXT NOT NULL, stage TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS event_sources(
 event_id TEXT NOT NULL REFERENCES case_events(id), item_id TEXT NOT NULL REFERENCES source_items(id),
 PRIMARY KEY(event_id,item_id));
CREATE TABLE IF NOT EXISTS stories(
 id TEXT PRIMARY KEY, locale TEXT NOT NULL DEFAULT 'en', title TEXT NOT NULL, label TEXT NOT NULL,
 genre TEXT NOT NULL, byline TEXT NOT NULL, deck TEXT NOT NULL, paragraphs TEXT NOT NULL, art TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS issues(
 id TEXT PRIMARY KEY, title TEXT NOT NULL, locale TEXT NOT NULL DEFAULT 'en', date TEXT NOT NULL, entries TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS corrections(
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id), date TEXT NOT NULL, note TEXT NOT NULL, action TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS by_case ON case_events(case_id,date);
CREATE TABLE IF NOT EXISTS weekly_events(
 event_id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id), week TEXT NOT NULL, included_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS workbook_requests (
  day TEXT NOT NULL,
  channel TEXT NOT NULL,
  resource TEXT NOT NULL CHECK (resource IN ('offer','sample')),
  hits INTEGER NOT NULL,
  PRIMARY KEY (day,channel,resource)
);
CREATE TABLE IF NOT EXISTS studio_wallets (
  id TEXT PRIMARY KEY, minutes INTEGER NOT NULL DEFAULT 0 CHECK(minutes >= 0),
  trial_used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS studio_orders (
  id TEXT PRIMARY KEY, wallet TEXT NOT NULL REFERENCES studio_wallets(id),
  minutes INTEGER NOT NULL, cents INTEGER NOT NULL, provider TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', stripe_id TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS studio_renders (
  wallet TEXT NOT NULL REFERENCES studio_wallets(id), episode TEXT NOT NULL,
  fingerprint TEXT NOT NULL, cost INTEGER NOT NULL, trial INTEGER NOT NULL,
  started INTEGER NOT NULL, token TEXT NOT NULL, mime TEXT, audio BLOB,
  PRIMARY KEY(wallet, episode)
);
CREATE TABLE IF NOT EXISTS photo_reviews(id TEXT PRIMARY KEY, query TEXT NOT NULL, info TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending', image BLOB, mime TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS photo_searches(query TEXT PRIMARY KEY, checked INTEGER NOT NULL);
