CREATE TABLE IF NOT EXISTS opciones_periodo (
  codigo TEXT PRIMARY KEY,
  etiqueta TEXT NOT NULL UNIQUE,
  orden SMALLINT NOT NULL UNIQUE CHECK (orden > 0)
);

INSERT INTO opciones_periodo (codigo, etiqueta, orden)
VALUES
  ('1d', 'Diario', 1),
  ('7d', 'Semanal', 2),
  ('15d', 'Quincenal', 3),
  ('1m', 'Mensual', 4),
  ('3m', 'Trimestral', 5),
  ('6m', 'Semestral', 6),
  ('1y', 'Anual', 7)
ON CONFLICT (codigo) DO UPDATE
SET etiqueta = EXCLUDED.etiqueta,
    orden = EXCLUDED.orden;

ALTER TABLE application_settings
  DROP CONSTRAINT IF EXISTS ck_application_settings_selector_opcion;

ALTER TABLE periodicidades
  DROP CONSTRAINT IF EXISTS ck_periodicidades_opcion;

ALTER TABLE selector_period_configurations
  DROP CONSTRAINT IF EXISTS selector_period_configurations_period_option_check;

ALTER TABLE periodicidad_period_configurations
  DROP CONSTRAINT IF EXISTS periodicidad_period_configurations_period_option_check;

ALTER TABLE periodos_financieros
  DROP CONSTRAINT IF EXISTS periodos_financieros_opcion_check;

ALTER TABLE application_settings
  DROP CONSTRAINT IF EXISTS fk_application_settings_opcion_periodo,
  ADD CONSTRAINT fk_application_settings_opcion_periodo
    FOREIGN KEY (selector_opcion) REFERENCES opciones_periodo(codigo)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

ALTER TABLE periodicidades
  DROP CONSTRAINT IF EXISTS fk_periodicidades_opcion_periodo,
  ADD CONSTRAINT fk_periodicidades_opcion_periodo
    FOREIGN KEY (opcion) REFERENCES opciones_periodo(codigo)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

ALTER TABLE selector_period_configurations
  DROP CONSTRAINT IF EXISTS fk_selector_period_configurations_opcion_periodo,
  ADD CONSTRAINT fk_selector_period_configurations_opcion_periodo
    FOREIGN KEY (period_option) REFERENCES opciones_periodo(codigo)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

ALTER TABLE periodicidad_period_configurations
  DROP CONSTRAINT IF EXISTS fk_periodicidad_period_configurations_opcion_periodo,
  ADD CONSTRAINT fk_periodicidad_period_configurations_opcion_periodo
    FOREIGN KEY (period_option) REFERENCES opciones_periodo(codigo)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

ALTER TABLE periodos_financieros
  DROP CONSTRAINT IF EXISTS fk_periodos_financieros_opcion_periodo,
  ADD CONSTRAINT fk_periodos_financieros_opcion_periodo
    FOREIGN KEY (opcion) REFERENCES opciones_periodo(codigo)
    ON UPDATE RESTRICT ON DELETE RESTRICT;
