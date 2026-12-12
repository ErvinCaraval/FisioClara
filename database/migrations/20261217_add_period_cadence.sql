ALTER TABLE application_settings
  ADD COLUMN IF NOT EXISTS period_mode TEXT NOT NULL DEFAULT 'calendario',
  ADD COLUMN IF NOT EXISTS period_interval SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS period_anchor_date DATE,
  ADD COLUMN IF NOT EXISTS period_custom_start DATE,
  ADD COLUMN IF NOT EXISTS period_custom_end DATE;

ALTER TABLE periodicidades
  ADD COLUMN IF NOT EXISTS period_mode TEXT NOT NULL DEFAULT 'calendario',
  ADD COLUMN IF NOT EXISTS period_interval SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS period_anchor_date DATE,
  ADD COLUMN IF NOT EXISTS period_custom_start DATE,
  ADD COLUMN IF NOT EXISTS period_custom_end DATE;

ALTER TABLE gastos_recurrentes
  ADD COLUMN IF NOT EXISTS modo_intervalo TEXT NOT NULL DEFAULT 'calendario',
  ADD COLUMN IF NOT EXISTS intervalo SMALLINT NOT NULL DEFAULT 1;

ALTER TABLE historial_gastos_recurrentes
  ADD COLUMN IF NOT EXISTS modo_intervalo_anterior TEXT,
  ADD COLUMN IF NOT EXISTS intervalo_anterior SMALLINT;

UPDATE app_state_meta
SET state_schema_version = 8
WHERE state_schema_version < 8;

ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 8;

ALTER TABLE application_settings
  ADD CONSTRAINT ck_application_settings_period_interval
    CHECK (period_interval BETWEEN 1 AND 32767),
  ADD CONSTRAINT ck_application_settings_period_mode
    CHECK (period_mode IN ('calendario', 'anclado', 'rango')),
  ADD CONSTRAINT ck_application_settings_period_dates
    CHECK (
      (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'rango' AND period_anchor_date IS NULL AND period_custom_start IS NOT NULL
        AND period_custom_end IS NOT NULL AND period_custom_start <= period_custom_end)
    );

ALTER TABLE periodicidades
  ADD CONSTRAINT ck_periodicidades_period_interval
    CHECK (period_interval BETWEEN 1 AND 32767),
  ADD CONSTRAINT ck_periodicidades_period_mode
    CHECK (period_mode IN ('calendario', 'anclado', 'rango')),
  ADD CONSTRAINT ck_periodicidades_period_dates
    CHECK (
      (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'rango' AND period_anchor_date IS NULL AND period_custom_start IS NOT NULL
        AND period_custom_end IS NOT NULL AND period_custom_start <= period_custom_end)
    );

ALTER TABLE gastos_recurrentes
  ADD CONSTRAINT ck_gastos_recurrentes_interval_mode
    CHECK (modo_intervalo IN ('calendario', 'anclado')),
  ADD CONSTRAINT ck_gastos_recurrentes_interval
    CHECK (intervalo BETWEEN 1 AND 32767);

ALTER TABLE historial_gastos_recurrentes
  ADD CONSTRAINT ck_historial_gastos_interval_mode
    CHECK (modo_intervalo_anterior IS NULL OR modo_intervalo_anterior IN ('calendario', 'anclado')),
  ADD CONSTRAINT ck_historial_gastos_interval
    CHECK (intervalo_anterior IS NULL OR intervalo_anterior BETWEEN 1 AND 32767);
