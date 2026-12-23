-- Damascus schema, version 3: what people learned from each test, written up
-- once it ends. The numbers come from the results, so only the words are kept.

CREATE TABLE findings (
  experiment_id TEXT PRIMARY KEY REFERENCES experiments (id) ON DELETE CASCADE,
  headline TEXT NOT NULL,
  -- JSON arrays of strings.
  learned TEXT NOT NULL,
  next TEXT NOT NULL,
  tags TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
