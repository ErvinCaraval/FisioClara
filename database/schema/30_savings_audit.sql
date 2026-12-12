CREATE TABLE IF NOT EXISTS apartados (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('porcentaje', 'fijo')),
  valor NUMERIC NOT NULL CHECK (valor > 0),
  base TEXT NOT NULL,
  destino TEXT NOT NULL,
  frecuencia TEXT NOT NULL,
  fecha_inicio DATE,
  primera_aplicacion DATE,
  fecha_fin DATE,
  estado TEXT NOT NULL CHECK (estado IN ('activa', 'suspendida', 'finalizada')),
  CHECK (tipo <> 'porcentaje' OR valor <= 100)
);

CREATE TABLE IF NOT EXISTS configuraciones_apartado (
  id TEXT PRIMARY KEY,
  apartado_id TEXT NOT NULL REFERENCES apartados(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  fecha_efectiva DATE,
  tipo TEXT CHECK (tipo IS NULL OR tipo IN ('porcentaje', 'fijo')),
  valor NUMERIC CHECK (valor IS NULL OR valor > 0),
  frecuencia TEXT,
  estado TEXT,
  fecha_inicio DATE,
  primera_aplicacion DATE,
  fecha_fin DATE,
  base TEXT,
  destino TEXT,
  CONSTRAINT uq_configuraciones_apartado_id UNIQUE (apartado_id, id),
  UNIQUE (apartado_id, sort_order),
  CHECK (tipo <> 'porcentaje' OR valor <= 100)
);

CREATE TABLE IF NOT EXISTS deducciones_apartado (
  id TEXT PRIMARY KEY,
  apartado_id TEXT NOT NULL REFERENCES apartados(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  estado TEXT,
  frecuencia TEXT,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  fecha_calculo DATE,
  porcentaje NUMERIC CHECK (porcentaje IS NULL OR porcentaje BETWEEN 0 AND 100),
  tipo TEXT,
  valor_configurado NUMERIC,
  ingresos BIGINT,
  gastos BIGINT,
  ganancia_neta BIGINT,
  monto BIGINT NOT NULL CHECK (monto >= 0),
  ganancia_real BIGINT,
  configuracion_version_id TEXT,
  configuracion_es_base BOOLEAN NOT NULL DEFAULT FALSE,
  movimientos_cobros INTEGER,
  movimientos_gastos INTEGER,
  CONSTRAINT fk_deducciones_configuracion_version
    FOREIGN KEY (apartado_id, configuracion_version_id)
    REFERENCES configuraciones_apartado(apartado_id, id)
    DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT ck_deducciones_configuracion_source
    CHECK (NOT configuracion_es_base OR configuracion_version_id IS NULL),
  UNIQUE (apartado_id, sort_order),
  CHECK (inicio <= fin)
);

CREATE INDEX IF NOT EXISTS idx_deducciones_configuracion
  ON deducciones_apartado(apartado_id, configuracion_version_id);

CREATE TABLE IF NOT EXISTS entregas_apartado (
  id TEXT PRIMARY KEY,
  apartado_id TEXT NOT NULL REFERENCES apartados(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  fecha DATE NOT NULL,
  monto BIGINT NOT NULL CHECK (monto > 0),
  periodo_id TEXT REFERENCES periodos_financieros(id) ON DELETE SET NULL,
  nombre_regla_snapshot TEXT NOT NULL,
  UNIQUE (apartado_id, sort_order)
);

CREATE INDEX IF NOT EXISTS idx_entregas_apartado_periodo
  ON entregas_apartado(periodo_id);

CREATE TABLE IF NOT EXISTS auditoria (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  fecha_hora TEXT NOT NULL,
  usuario TEXT NOT NULL,
  accion TEXT NOT NULL,
  detalle TEXT NOT NULL,
  anterior TEXT NOT NULL,
  nuevo TEXT NOT NULL
);
