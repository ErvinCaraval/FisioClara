ALTER TABLE application_settings
  DROP CONSTRAINT ck_application_settings_period_dates,
  ADD CONSTRAINT ck_application_settings_period_dates
    CHECK (
      (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'rango' AND period_custom_start IS NOT NULL AND period_custom_end IS NOT NULL
        AND period_custom_start <= period_custom_end)
    );

ALTER TABLE periodicidades
  DROP CONSTRAINT ck_periodicidades_period_dates,
  ADD CONSTRAINT ck_periodicidades_period_dates
    CHECK (
      (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'rango' AND period_custom_start IS NOT NULL AND period_custom_end IS NOT NULL
        AND period_custom_start <= period_custom_end)
    );

ALTER TABLE selector_period_configurations
  DROP CONSTRAINT selector_period_configurations_check,
  ADD CONSTRAINT selector_period_configurations_check
    CHECK (
      (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'rango' AND period_custom_start IS NOT NULL AND period_custom_end IS NOT NULL
        AND period_custom_start <= period_custom_end)
    );

ALTER TABLE periodicidad_period_configurations
  DROP CONSTRAINT periodicidad_period_configurations_check,
  ADD CONSTRAINT periodicidad_period_configurations_check
    CHECK (
      (period_mode = 'calendario' AND period_anchor_date IS NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'anclado' AND period_anchor_date IS NOT NULL AND period_custom_start IS NULL AND period_custom_end IS NULL)
      OR
      (period_mode = 'rango' AND period_custom_start IS NOT NULL AND period_custom_end IS NOT NULL
        AND period_custom_start <= period_custom_end)
    );
