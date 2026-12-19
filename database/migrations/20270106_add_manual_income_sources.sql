CREATE TABLE IF NOT EXISTS fuentes_ingresos (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_fuentes_ingresos_nombre_normalizado
  ON fuentes_ingresos (
    lower(regexp_replace(normalize(nombre, NFKC), '^[[:space:]]+|[[:space:]]+$', '', 'g'))
  );

ALTER TABLE cobros
  ADD COLUMN IF NOT EXISTS origen TEXT,
  ADD COLUMN IF NOT EXISTS fuente_ingreso_id TEXT,
  ADD COLUMN IF NOT EXISTS concepto TEXT NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_cobros_fuente_ingreso' AND conrelid = 'cobros'::regclass
  ) THEN
    ALTER TABLE cobros
      ADD CONSTRAINT fk_cobros_fuente_ingreso
      FOREIGN KEY (fuente_ingreso_id) REFERENCES fuentes_ingresos(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ck_cobros_origen' AND conrelid = 'cobros'::regclass
  ) THEN
    ALTER TABLE cobros
      ADD CONSTRAINT ck_cobros_origen
      CHECK (origen IS NULL OR origen IN ('cita', 'manual'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ck_cobros_manual_fuente' AND conrelid = 'cobros'::regclass
  ) THEN
    ALTER TABLE cobros
      ADD CONSTRAINT ck_cobros_manual_fuente
      CHECK (origen <> 'manual' OR fuente_ingreso_id IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cobros_fuente_ingreso ON cobros(fuente_ingreso_id);
