CREATE TABLE gastos_recurrentes (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  categoria_id TEXT NOT NULL REFERENCES categorias_gastos(id) ON DELETE RESTRICT,
  frecuencia TEXT NOT NULL CHECK (
    frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual')
  ),
  intervalo SMALLINT NOT NULL DEFAULT 1 CHECK (intervalo BETWEEN 1 AND 365),
  valor_establecido BIGINT NOT NULL CHECK (valor_establecido > 0),
  tipo_importe TEXT NOT NULL DEFAULT 'fijo' CHECK (tipo_importe IN ('fijo', 'variable')),
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE,
  estado TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'suspendida', 'finalizada')),
  CHECK (fecha_fin IS NULL OR fecha_fin >= fecha_inicio),
  CHECK (length(btrim(nombre)) > 0)
);

CREATE INDEX idx_gastos_recurrentes_categoria
  ON gastos_recurrentes(categoria_id);

ALTER TABLE otros_gastos
  ADD COLUMN gasto_recurrente_id TEXT,
  ADD COLUMN fecha_programada DATE,
  ADD CONSTRAINT fk_otros_gastos_recurrentes
    FOREIGN KEY (gasto_recurrente_id) REFERENCES gastos_recurrentes(id) ON DELETE SET NULL,
  ADD CONSTRAINT ck_otros_gastos_programados
    CHECK (
      (gasto_recurrente_id IS NULL AND fecha_programada IS NULL) OR
      (gasto_recurrente_id IS NOT NULL AND fecha_programada IS NOT NULL)
    );

CREATE UNIQUE INDEX uq_otros_gastos_recurrentes_fecha
  ON otros_gastos(gasto_recurrente_id, fecha_programada)
  WHERE gasto_recurrente_id IS NOT NULL;

CREATE TABLE gastos_recurrentes_ocurrencias (
  gasto_recurrente_id TEXT NOT NULL REFERENCES gastos_recurrentes(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  gasto_id TEXT REFERENCES otros_gastos(id) ON DELETE SET NULL,
  omitida BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (gasto_recurrente_id, fecha),
  UNIQUE (gasto_id),
  CHECK (NOT omitida OR gasto_id IS NULL)
);

UPDATE app_state_meta
SET state_schema_version = 11
WHERE state_schema_version < 11;

ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 11;
