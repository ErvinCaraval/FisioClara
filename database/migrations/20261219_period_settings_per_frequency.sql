CREATE TABLE IF NOT EXISTS selector_period_configurations (
  period_option TEXT PRIMARY KEY CHECK (period_option IN ('1d', '7d', '15d', '1m', '3m', '6m', '1y')),
  period_mode TEXT NOT NULL CHECK (period_mode IN ('calendario', 'anclado', 'rango')),
  period_interval SMALLINT NOT NULL CHECK (period_interval BETWEEN 1 AND 32767),
  period_anchor_date DATE,
  period_custom_start DATE,
  period_custom_end DATE,
  CHECK (
    (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
    OR
    (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
    OR
    (period_mode = 'rango' AND period_anchor_date IS NULL AND period_custom_start IS NOT NULL
      AND period_custom_end IS NOT NULL AND period_custom_start <= period_custom_end)
  )
);

CREATE TABLE IF NOT EXISTS periodicidad_period_configurations (
  module_key TEXT NOT NULL REFERENCES periodicidades(module_key) ON DELETE CASCADE,
  period_option TEXT NOT NULL CHECK (period_option IN ('1d', '7d', '15d', '1m', '3m', '6m', '1y')),
  period_mode TEXT NOT NULL CHECK (period_mode IN ('calendario', 'anclado', 'rango')),
  period_interval SMALLINT NOT NULL CHECK (period_interval BETWEEN 1 AND 32767),
  period_anchor_date DATE,
  period_custom_start DATE,
  period_custom_end DATE,
  PRIMARY KEY (module_key, period_option),
  CHECK (
    (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
    OR
    (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
    OR
    (period_mode = 'rango' AND period_anchor_date IS NULL AND period_custom_start IS NOT NULL
      AND period_custom_end IS NOT NULL AND period_custom_start <= period_custom_end)
  )
);

INSERT INTO selector_period_configurations
  (period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
SELECT selector_opcion, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end
FROM application_settings
WHERE period_mode <> 'calendario'
ON CONFLICT (period_option) DO NOTHING;

INSERT INTO periodicidad_period_configurations
  (module_key, period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
SELECT module_key, opcion, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end
FROM periodicidades
WHERE period_mode <> 'calendario'
ON CONFLICT (module_key, period_option) DO NOTHING;

UPDATE app_state_meta
SET state_schema_version = 9
WHERE state_schema_version < 9;

ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 9;
