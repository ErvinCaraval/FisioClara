CREATE TABLE IF NOT EXISTS app_state_meta (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL CHECK (revision > 0),
  updated_at TIMESTAMPTZ NOT NULL,
  demo_data_version INTEGER NOT NULL DEFAULT 6,
  state_schema_version INTEGER NOT NULL DEFAULT 6
);

CREATE TABLE IF NOT EXISTS application_settings (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  tipo_empresa TEXT NOT NULL,
  selector_opcion TEXT NOT NULL,
  selector_fecha_referencia DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS periodicidades (
  module_key TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  opcion TEXT NOT NULL,
  estado TEXT NOT NULL,
  es_legal_mixta BOOLEAN NOT NULL DEFAULT FALSE
);

