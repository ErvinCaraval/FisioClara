ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS rol TEXT NOT NULL DEFAULT 'usuario';

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS estado_acceso TEXT NOT NULL DEFAULT 'activo';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'usuarios_rol_check'
      AND conrelid = 'usuarios'::regclass
  ) THEN
    ALTER TABLE usuarios
      ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('admin', 'usuario'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'usuarios_estado_acceso_check'
      AND conrelid = 'usuarios'::regclass
  ) THEN
    ALTER TABLE usuarios
      ADD CONSTRAINT usuarios_estado_acceso_check
      CHECK (estado_acceso IN ('pendiente', 'activo', 'bloqueado'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_usuarios_estado_acceso
  ON usuarios (estado_acceso, id);
