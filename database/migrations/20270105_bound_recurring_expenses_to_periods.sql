ALTER TABLE gastos_recurrentes
  ADD COLUMN IF NOT EXISTS periodo_id TEXT
    REFERENCES periodos_financieros(id) ON DELETE SET NULL;

UPDATE app_state_meta
SET state_schema_version = 13
WHERE state_schema_version < 13;

ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 13;
