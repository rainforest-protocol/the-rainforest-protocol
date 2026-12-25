-- D1 (SQLite) schema. Privacy: no IP, User-Agent or other tracking columns by design.
CREATE TABLE IF NOT EXISTS samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  story TEXT NOT NULL,
  author TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL
);
