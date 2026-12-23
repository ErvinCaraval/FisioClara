CREATE TABLE IF NOT EXISTS period_customization_snapshots (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  period_option TEXT NOT NULL REFERENCES opciones_periodo(codigo),
  selector_fecha_referencia DATE NOT NULL,
  period_mode TEXT NOT NULL CHECK (period_mode IN ('calendario', 'anclado', 'rango')),
  period_interval SMALLINT NOT NULL CHECK (period_interval BETWEEN 1 AND 32767),
  period_anchor_date DATE,
  period_custom_start DATE,
  period_custom_end DATE,
  has_period_option_adjustment BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (
    (period_mode = 'calendario' AND period_anchor_date IS NULL
      AND period_custom_start IS NULL AND period_custom_end IS NULL)
    OR
    (period_mode = 'anclado' AND period_anchor_date IS NOT NULL
      AND period_custom_start IS NULL AND period_custom_end IS NULL)
    OR
    (period_mode = 'rango' AND period_custom_start IS NOT NULL
      AND period_custom_end IS NOT NULL AND period_custom_start <= period_custom_end)
  )
);

UPDATE app_state_meta
SET state_schema_version = 14
WHERE state_schema_version < 14;

ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 14;
