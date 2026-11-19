-- Limited-time quests programmed by the admin (Settings > Event quests in the app, admin only).
-- Public read: `GET /quests/live`. Each device measures the progress on its own local data and pays
-- the XP locally, once per quest (`xp_transactions.source_key = 'event:<id>'`).
-- `metric` must be one of `QUEST_METRICS` (src/domain/questBoard.ts, server/api/src/eventQuests.ts).

CREATE TABLE IF NOT EXISTS event_quests (
  id          text        PRIMARY KEY,
  title       text        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 60),
  description text        NOT NULL DEFAULT '' CHECK (char_length(description) <= 200),
  metric      text        NOT NULL CHECK (metric IN (
                'focus_sessions', 'focus_minutes', 'blocker_sessions', 'blocker_minutes',
                'habit_checks', 'streak_days', 'journal_days', 'why_reads')),
  target      integer     NOT NULL CHECK (target BETWEEN 1 AND 10000),
  xp          integer     NOT NULL CHECK (xp BETWEEN 1 AND 500),
  starts_at   bigint      NOT NULL,              -- epoch ms
  ends_at     bigint      NOT NULL,              -- epoch ms, exclusive
  created_by  text        NOT NULL,              -- Neon Auth user id of the admin
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK (ends_at - starts_at <= 31 * 86400000::bigint)
);

CREATE INDEX IF NOT EXISTS event_quests_ends_idx ON event_quests (ends_at);
