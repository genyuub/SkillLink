-- How much of each study video a student has really watched (counted by the player, capped by the server).
CREATE TABLE IF NOT EXISTS roadmap_watch_progress (
  user_id TEXT NOT NULL REFERENCES auth_accounts(user_id) ON DELETE CASCADE,
  field_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  youtube_id TEXT NOT NULL,
  watched_seconds INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,   -- length of the part to watch
  last_position INTEGER NOT NULL DEFAULT 0,      -- where to resume
  first_report_at TIMESTAMPTZ,                   -- when watching started: total credit can never outrun the clock
  last_report_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, field_id, skill_id, youtube_id)
);
