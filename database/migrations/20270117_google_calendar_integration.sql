CREATE TABLE IF NOT EXISTS google_calendar_connections (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  google_email TEXT NOT NULL,
  encrypted_refresh_token TEXT NOT NULL,
  scope TEXT NOT NULL,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS google_calendar_sync_queue (
  appointment_id TEXT PRIMARY KEY,
  google_event_id TEXT NOT NULL UNIQUE
    CHECK (google_event_id ~ '^[0-9a-f]{32}$'),
  operation TEXT NOT NULL CHECK (operation IN ('upsert', 'delete')),
  payload JSONB,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'failed', 'synced')),
  generation INTEGER NOT NULL DEFAULT 1 CHECK (generation > 0),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (operation = 'upsert' AND jsonb_typeof(payload) = 'object') OR
    (operation = 'delete' AND payload IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_google_calendar_sync_ready
  ON google_calendar_sync_queue (next_attempt_at, updated_at)
  WHERE status IN ('pending', 'failed');

CREATE INDEX IF NOT EXISTS idx_google_calendar_sync_locked
  ON google_calendar_sync_queue (locked_until)
  WHERE status = 'processing';
