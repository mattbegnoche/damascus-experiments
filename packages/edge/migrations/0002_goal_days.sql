-- Damascus schema, version 2: every conversion a site sends, counted per goal
-- per UTC day, whether or not a running test measures the goal. The
-- conversions table keeps only those from visitors in a test.

CREATE TABLE goal_days (
  goal_id TEXT NOT NULL REFERENCES goals (id) ON DELETE CASCADE,
  -- YYYY-MM-DD in UTC.
  day TEXT NOT NULL,
  conversions INTEGER NOT NULL,
  PRIMARY KEY (goal_id, day)
);
