ALTER TABLE sesiones_autenticacion
  ADD COLUMN tab_id_hash TEXT,
  ADD CONSTRAINT ck_sesiones_autenticacion_tab_id_hash
    CHECK (tab_id_hash IS NULL OR tab_id_hash ~ '^[a-f0-9]{64}$');
