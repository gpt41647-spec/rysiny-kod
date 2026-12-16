-- PREVIEW ONLY: initialize the isolated Cloudflare D1 database for
-- audit/hardening-2026-12 (database: rysiny-kod-preview).
-- Do NOT run this against the production database.
-- Safe to run more than once: CREATE TABLE IF NOT EXISTS + INSERT OR IGNORE.
-- This creates the complete current schema, including columns from migrations
-- 0002_live_counters.sql and 0003_final_snapshot.sql.

CREATE TABLE IF NOT EXISTS state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  phase TEXT NOT NULL DEFAULT 'lobby',
  q INTEGER NOT NULL DEFAULT -1,
  deadline REAL NOT NULL DEFAULT 0,
  top INTEGER NOT NULL DEFAULT 5,
  player_count INTEGER NOT NULL DEFAULT 0,
  answer_count INTEGER NOT NULL DEFAULT 0,
  question_answer_count INTEGER NOT NULL DEFAULT 0,
  final_leaders TEXT
);

INSERT OR IGNORE INTO state (
  id, phase, q, deadline, top,
  player_count, answer_count, question_answer_count, final_leaders
) VALUES (1, 'lobby', -1, 0, 5, 0, 0, 0, NULL);

CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  norm TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS answers (
  player_id TEXT NOT NULL,
  q INTEGER NOT NULL,
  answer INTEGER NOT NULL,
  elapsed REAL NOT NULL,
  PRIMARY KEY (player_id, q),
  FOREIGN KEY (player_id) REFERENCES players(id)
);

CREATE INDEX IF NOT EXISTS idx_answers_q ON answers(q);

CREATE TABLE IF NOT EXISTS question_keys (
  q INTEGER PRIMARY KEY,
  correct INTEGER NOT NULL
);

INSERT OR IGNORE INTO question_keys (q, correct)
VALUES (0,1),(1,1),(2,0),(3,1),(4,1),(5,1),(6,0),(7,2),(8,2),(9,0);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
