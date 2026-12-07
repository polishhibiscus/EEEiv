CREATE TABLE IF NOT EXISTS rail_snapshot (
  run_key TEXT PRIMARY KEY,
  observed_at TEXT NOT NULL,
  payload TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rail_refresh (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_slot INTEGER NOT NULL,
  retry_at INTEGER NOT NULL DEFAULT 0
);
