ALTER TABLE enlaces_configuracion_admin
  ADD COLUMN consumido_por_usuario_id BIGINT,
  ADD CONSTRAINT fk_enlaces_configuracion_admin_usuario_consumidor
    FOREIGN KEY (consumido_por_usuario_id)
    REFERENCES usuarios(id)
    ON DELETE SET NULL;
