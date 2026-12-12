CREATE TABLE IF NOT EXISTS usuarios (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  correo_google TEXT NOT NULL UNIQUE
    CHECK (correo_google ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  nombre TEXT NOT NULL CHECK (btrim(nombre) <> ''),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Existing browser sessions must reauthenticate against the new user identity.
DELETE FROM sesiones_autenticacion;

DROP INDEX IF EXISTS uq_sesiones_autenticacion_correo;

ALTER TABLE sesiones_autenticacion
  DROP CONSTRAINT IF EXISTS ck_sesiones_autenticacion_correo,
  DROP COLUMN IF EXISTS correo,
  DROP COLUMN IF EXISTS nombre,
  ADD COLUMN IF NOT EXISTS usuario_id SMALLINT;

ALTER TABLE sesiones_autenticacion
  ALTER COLUMN usuario_id SET NOT NULL,
  DROP CONSTRAINT IF EXISTS fk_sesiones_autenticacion_usuario,
  ADD CONSTRAINT fk_sesiones_autenticacion_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_sesiones_autenticacion_usuario
  ON sesiones_autenticacion (usuario_id);
