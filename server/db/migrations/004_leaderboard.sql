-- World leaderboard (opt-in). A player joins from the app; each device then sends its own measured
-- snapshot for the current week, month and all time (`PUT /me/leaderboard`, server/api/src/leaderboard.ts).
-- Only measured activity is stored: timer focus (no manual or corrected session), active days built
-- on it, and the average screen time where Android measures it. The server computes `level` from the
-- XP and `power` (0–1000) from the stored values, never from the request.
-- Public read: `GET /leaderboard`. `user_id` (the JWT `sub`) is never exposed: `player_id` is.

CREATE TABLE IF NOT EXISTS leaderboard_players (
  user_id        text        PRIMARY KEY,
  player_id      uuid        NOT NULL UNIQUE,
  pseudo         text        NOT NULL CHECK (char_length(pseudo) BETWEEN 1 AND 24),
  total_xp       integer     NOT NULL CHECK (total_xp >= 0),
  level          integer     NOT NULL CHECK (level >= 1),
  avatar_version text        NULL,
  avatar_jpeg    bytea       NULL CHECK (avatar_jpeg IS NULL OR octet_length(avatar_jpeg) <= 32768),
  joined_at      timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leaderboard_stats (
  user_id        text        NOT NULL REFERENCES leaderboard_players (user_id) ON DELETE CASCADE,
  period         text        NOT NULL CHECK (period IN ('week', 'month', 'all')),
  period_key     text        NOT NULL,            -- Monday `YYYY-MM-DD`, `YYYY-MM`, or `all` (player's local calendar)
  focus_sec      integer     NOT NULL CHECK (focus_sec >= 0),
  active_days    integer     NOT NULL CHECK (active_days >= 0),
  period_days    integer     NOT NULL CHECK (period_days >= 1),
  screen_avg_sec integer     NULL CHECK (screen_avg_sec IS NULL OR screen_avg_sec BETWEEN 0 AND 86400),
  screen_days    integer     NOT NULL DEFAULT 0 CHECK (screen_days >= 0),
  power          integer     NOT NULL CHECK (power BETWEEN 0 AND 1000),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, period, period_key)
);

CREATE INDEX IF NOT EXISTS leaderboard_stats_power_idx ON leaderboard_stats (period, period_key, power DESC);
CREATE INDEX IF NOT EXISTS leaderboard_stats_focus_idx ON leaderboard_stats (period, period_key, focus_sec DESC);
