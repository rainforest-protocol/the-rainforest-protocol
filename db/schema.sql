-- D1 (SQLite) schema for The Rainforest Protocol v2.
-- Privacy: Zero PII. No IP address, User-Agent, email, or tracking columns by design.
CREATE TABLE IF NOT EXISTS samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  story TEXT NOT NULL,
  author TEXT NOT NULL,
  handle TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT '',
  likes INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL
);
