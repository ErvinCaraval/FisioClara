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

ALTER TABLE cobros
  ADD COLUMN IF NOT EXISTS periodo_id TEXT REFERENCES periodos_financieros(id) ON DELETE RESTRICT;

ALTER TABLE otros_gastos
  ADD COLUMN IF NOT EXISTS periodo_id TEXT REFERENCES periodos_financieros(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_cobros_periodo ON cobros(periodo_id);
CREATE INDEX IF NOT EXISTS idx_otros_gastos_periodo ON otros_gastos(periodo_id);
