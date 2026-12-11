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
  configuracion_id TEXT,
  movimientos_cobros INTEGER,
  movimientos_gastos INTEGER,
  UNIQUE (apartado_id, sort_order),
  CHECK (inicio <= fin)
);

CREATE TABLE IF NOT EXISTS entregas_apartado (
  id TEXT PRIMARY KEY,
  apartado_id TEXT NOT NULL REFERENCES apartados(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  fecha DATE NOT NULL,
  monto BIGINT NOT NULL CHECK (monto > 0),
  UNIQUE (apartado_id, sort_order)
);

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
