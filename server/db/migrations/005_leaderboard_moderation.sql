-- Leaderboard moderation (App Store guideline 1.2, Google Play UGC policy): pseudos and photos are
-- public, so players can be reported, the server filters names, hides reported content and lets an
-- admin review it (server/api/src/moderation.ts).
-- - name_hidden / photo_hidden: the board shows "Player XXXX" and the app logo instead.
--   Set automatically once enough distinct people report the player, or by an admin.
-- - banned_at: the player is left out of every board and cannot send snapshots again.

ALTER TABLE leaderboard_players ADD COLUMN IF NOT EXISTS name_hidden  boolean     NOT NULL DEFAULT false;
ALTER TABLE leaderboard_players ADD COLUMN IF NOT EXISTS photo_hidden boolean     NOT NULL DEFAULT false;
ALTER TABLE leaderboard_players ADD COLUMN IF NOT EXISTS banned_at    timestamptz NULL;

-- One open report per reporter and player; reporting again updates it. `reporter` is the Neon Auth
-- user id, or `ip:<sha256>` for a report sent without an account.
CREATE TABLE IF NOT EXISTS leaderboard_reports (
  player_id   uuid        NOT NULL REFERENCES leaderboard_players (player_id) ON DELETE CASCADE,
  reporter    text        NOT NULL CHECK (char_length(reporter) BETWEEN 1 AND 128),
  reason      text        NOT NULL CHECK (reason IN ('name', 'photo', 'cheating', 'other')),
  note        text        NULL CHECK (note IS NULL OR char_length(note) <= 280),
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz NULL,
  resolution  text        NULL CHECK (resolution IS NULL OR resolution IN ('hide_name', 'hide_photo', 'ban', 'dismiss', 'restore')),
  PRIMARY KEY (player_id, reporter)
);

CREATE INDEX IF NOT EXISTS leaderboard_reports_open_idx ON leaderboard_reports (created_at) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS leaderboard_reports_reporter_idx ON leaderboard_reports (reporter, created_at);
