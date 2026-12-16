-- Cloudflare D1 Schema for Dario Daily (达选)

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  quote_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_quote_id ON comments (quote_id, created_at DESC);

CREATE TABLE IF NOT EXISTS comment_reactions (
  comment_id TEXT NOT NULL,
  mood TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (comment_id, mood)
);

CREATE TABLE IF NOT EXISTS quote_reactions (
  quote_id TEXT NOT NULL,
  mood TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (quote_id, mood)
);

CREATE TABLE IF NOT EXISTS nicknames (
  key TEXT PRIMARY KEY,
  owner TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS site_stats (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);
