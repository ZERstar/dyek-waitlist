CREATE TABLE IF NOT EXISTS signups (
  email TEXT PRIMARY KEY,
  market TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
