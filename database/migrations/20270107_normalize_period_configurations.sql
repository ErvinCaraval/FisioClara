DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM application_settings AS settings
    JOIN selector_period_configurations AS config
      ON config.period_option = settings.selector_opcion
    WHERE config.period_mode IS DISTINCT FROM settings.period_mode
       OR config.period_interval IS DISTINCT FROM settings.period_interval
       OR config.period_anchor_date IS DISTINCT FROM settings.period_anchor_date
       OR config.period_custom_start IS DISTINCT FROM settings.period_custom_start
       OR config.period_custom_end IS DISTINCT FROM settings.period_custom_end
  ) THEN
    RAISE EXCEPTION
      'La configuración activa del selector no coincide con su configuración por período; se requiere reconciliación explícita.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM periodicidades AS module
    JOIN periodicidad_period_configurations AS config
      ON config.module_key = module.module_key
     AND config.period_option = module.opcion
    WHERE config.period_mode IS DISTINCT FROM module.period_mode
       OR config.period_interval IS DISTINCT FROM module.period_interval
       OR config.period_anchor_date IS DISTINCT FROM module.period_anchor_date
       OR config.period_custom_start IS DISTINCT FROM module.period_custom_start
       OR config.period_custom_end IS DISTINCT FROM module.period_custom_end
  ) THEN
    RAISE EXCEPTION
      'Una periodicidad activa no coincide con su configuración por período; se requiere reconciliación explícita.';
  END IF;
END;
$$;

INSERT INTO selector_period_configurations
  (period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
SELECT selector_opcion, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end
FROM application_settings
ON CONFLICT (period_option) DO NOTHING;

INSERT INTO periodicidad_period_configurations
  (module_key, period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
SELECT module_key, opcion, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end
FROM periodicidades
ON CONFLICT (module_key, period_option) DO NOTHING;

ALTER TABLE application_settings
  ADD CONSTRAINT fk_application_settings_active_period_configuration
    FOREIGN KEY (selector_opcion)
    REFERENCES selector_period_configurations(period_option)
    DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE periodicidades
  ADD CONSTRAINT fk_periodicidades_active_period_configuration
    FOREIGN KEY (module_key, opcion)
    REFERENCES periodicidad_period_configurations(module_key, period_option)
    DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE application_settings
  DROP COLUMN period_mode,
  DROP COLUMN period_interval,
  DROP COLUMN period_anchor_date,
  DROP COLUMN period_custom_start,
  DROP COLUMN period_custom_end;

ALTER TABLE periodicidades
  DROP COLUMN period_mode,
  DROP COLUMN period_interval,
  DROP COLUMN period_anchor_date,
  DROP COLUMN period_custom_start,
  DROP COLUMN period_custom_end;
