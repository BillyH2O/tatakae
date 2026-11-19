-- Cloud copy of the device SQLite rows, one generic table so local migrations never need a
-- server change. Last-write-wins per (user, table, row) on updated_at (epoch ms, device clock).
-- server_seq orders changes for incremental pulls (`GET /sync/pull?since=<server_seq>`).

CREATE SEQUENCE IF NOT EXISTS sync_server_seq;

CREATE TABLE IF NOT EXISTS sync_records (
  user_id     text        NOT NULL,              -- Neon Auth user id (JWT `sub`)
  table_name  text        NOT NULL,
  row_id      text        NOT NULL,              -- local primary key, as text
  data        jsonb,                             -- full local row; NULL when deleted
  deleted     boolean     NOT NULL DEFAULT false,
  updated_at  bigint      NOT NULL,              -- device epoch ms of the change
  device_id   text        NOT NULL,
  server_seq  bigint      NOT NULL DEFAULT nextval('sync_server_seq'),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, table_name, row_id),
  CHECK (deleted OR data IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS sync_records_pull_idx ON sync_records (user_id, server_seq);
