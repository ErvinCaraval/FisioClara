CREATE TABLE IF NOT EXISTS enlaces_configuracion_admin (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  token_hash TEXT NOT NULL CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  expira_en TIMESTAMPTZ NOT NULL,
  consumido_en TIMESTAMPTZ
);

ALTER TABLE auditoria_accesos_admin
  DROP CONSTRAINT IF EXISTS auditoria_accesos_admin_accion_check;

ALTER TABLE auditoria_accesos_admin
  ADD CONSTRAINT auditoria_accesos_admin_accion_check
  CHECK (
    accion IN (
      'consultar_datos',
      'aprobar_usuario',
      'bloquear_usuario',
      'reactivar_usuario',
      'promover_administrador',
      'revocar_administrador'
    )
  );
