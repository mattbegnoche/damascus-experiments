-- Damascus schema, version 1. Timestamps are ISO 8601 strings in UTC.
-- JSON columns hold values the API validated with @damascus/core's schemas.

CREATE TABLE workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sites (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  platform TEXT NOT NULL,
  settings TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX sites_by_workspace ON sites (workspace_id);

CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  settings TEXT NOT NULL,
  count TEXT NOT NULL,
  value REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (site_id, key)
);

CREATE TABLE experiments (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  hypothesis TEXT,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  page TEXT NOT NULL,
  audience TEXT,
  traffic INTEGER NOT NULL,
  variants TEXT NOT NULL,
  primary_goal_id TEXT NOT NULL REFERENCES goals (id),
  secondary_goal_ids TEXT NOT NULL DEFAULT '[]',
  winner TEXT,
  -- Changing the split or the primary goal starts a new results period.
  period INTEGER NOT NULL DEFAULT 1,
  period_started_at TEXT,
  started_at TEXT,
  ended_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (site_id, key)
);

CREATE INDEX experiments_by_status ON experiments (site_id, status);

-- One row per visitor per test period: the exact source for results.
CREATE TABLE exposures (
  experiment_id TEXT NOT NULL REFERENCES experiments (id) ON DELETE CASCADE,
  period INTEGER NOT NULL,
  vid TEXT NOT NULL,
  variant TEXT NOT NULL,
  device TEXT,
  exposed_at TEXT NOT NULL,
  PRIMARY KEY (experiment_id, period, vid)
);

CREATE INDEX exposures_by_visitor ON exposures (vid);

-- A conversion counts only for a visitor with an exposure in the same period.
CREATE TABLE conversions (
  experiment_id TEXT NOT NULL REFERENCES experiments (id) ON DELETE CASCADE,
  period INTEGER NOT NULL,
  vid TEXT NOT NULL,
  goal_id TEXT NOT NULL REFERENCES goals (id) ON DELETE CASCADE,
  variant TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  value REAL NOT NULL DEFAULT 0,
  first_at TEXT NOT NULL,
  last_at TEXT NOT NULL,
  PRIMARY KEY (experiment_id, period, vid, goal_id)
);

CREATE TABLE activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id TEXT,
  subject TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX activity_by_site ON activity (site_id, id);
