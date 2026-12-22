CREATE TABLE IF NOT EXISTS onboarding_progress (
  user_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('usuario', 'admin')),
  progress JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_onboarding_progress_updated
  ON onboarding_progress (updated_at DESC);
