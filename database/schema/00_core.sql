CREATE TABLE IF NOT EXISTS app_state_meta (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL CHECK (revision > 0),
  updated_at TIMESTAMPTZ NOT NULL,
  demo_data_version INTEGER NOT NULL DEFAULT 6,
  state_schema_version INTEGER NOT NULL DEFAULT 9
);

CREATE TABLE IF NOT EXISTS opciones_periodo (
  codigo TEXT PRIMARY KEY,
  etiqueta TEXT NOT NULL UNIQUE,
  orden SMALLINT NOT NULL UNIQUE CHECK (orden > 0)
);

CREATE TABLE IF NOT EXISTS periodos_financieros (
  id TEXT PRIMARY KEY,
  opcion TEXT NOT NULL CHECK (opcion IN ('1d', '7d', '15d', '1m', '3m', '6m', '1y')),
  etiqueta TEXT NOT NULL,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('abierto', 'cerrado')),
  cerrado_en TIMESTAMPTZ,
  CHECK (fecha_inicio <= fecha_fin),
  CHECK (
    (estado = 'abierto' AND cerrado_en IS NULL) OR
    (estado = 'cerrado' AND cerrado_en IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS application_settings (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  tipo_empresa TEXT NOT NULL,
  selector_opcion TEXT NOT NULL,
  selector_fecha_referencia DATE NOT NULL,
  period_mode TEXT NOT NULL DEFAULT 'calendario',
  period_interval SMALLINT NOT NULL DEFAULT 1,
  period_anchor_date DATE,
  period_custom_start DATE,
  period_custom_end DATE,
  period_customization_lock TEXT
);

CREATE TABLE IF NOT EXISTS periodicidades (
  module_key TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  opcion TEXT NOT NULL,
  estado TEXT NOT NULL,
  es_legal_mixta BOOLEAN NOT NULL DEFAULT FALSE,
  period_mode TEXT NOT NULL DEFAULT 'calendario',
  period_interval SMALLINT NOT NULL DEFAULT 1,
  period_anchor_date DATE,
  period_custom_start DATE,
  period_custom_end DATE
);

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

