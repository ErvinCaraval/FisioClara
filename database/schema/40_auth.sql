CREATE TABLE IF NOT EXISTS sesiones_autenticacion (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  csrf_token TEXT NOT NULL,
  correo TEXT NOT NULL,
  nombre TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expira_en TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sesiones_autenticacion_expira
  ON sesiones_autenticacion(expira_en);
