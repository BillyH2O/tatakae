-- Dated challenges the admin programs for every player ("Winter Arc", 66 days): a name, an image,
-- a start day, a length in days and a list of daily quests (Settings > Admin > Campaigns in the app).
-- Public read: `GET /campaigns/live`. Each device keeps its own enrollment and checks, measures its
-- own data and pays the XP locally (`campaign:<id>:<day>`, `campaign:<id>:finish`).
-- `quests` is validated by the API (server/api/src/campaigns.ts): 1 to 8 items
-- `{ id, title, icon, kind: 'check' | 'metric', metric?, target? }`.

CREATE TABLE IF NOT EXISTS event_campaigns (
  id          text        PRIMARY KEY,
  title       text        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 60),
  description text        NOT NULL DEFAULT '' CHECK (char_length(description) <= 400),
  image       text        NOT NULL DEFAULT '' CHECK (char_length(image) <= 500),
  color       text        NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  start_day   date        NOT NULL,              -- local day, read in each player's own time zone
  days        integer     NOT NULL CHECK (days BETWEEN 1 AND 120),
  day_xp      integer     NOT NULL CHECK (day_xp BETWEEN 0 AND 200),
  finish_xp   integer     NOT NULL CHECK (finish_xp BETWEEN 0 AND 2000),
  quests      jsonb       NOT NULL CHECK (jsonb_typeof(quests) = 'array'),
  created_by  text        NOT NULL,              -- Neon Auth user id of the admin
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS event_campaigns_start_idx ON event_campaigns (start_day);
