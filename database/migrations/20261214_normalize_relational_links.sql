ALTER TABLE cobros
  ADD COLUMN IF NOT EXISTS es_grupal BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE deducciones_apartado
  ADD COLUMN IF NOT EXISTS configuracion_version_id TEXT,
  ADD COLUMN IF NOT EXISTS configuracion_es_base BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE otros_gastos
  ADD COLUMN IF NOT EXISTS fecha_ocurrencia DATE;

DO $$
DECLARE
  has_legacy_appointment_columns BOOLEAN;
  has_duplicate_allocations BOOLEAN;
  has_conflicting_payment_links BOOLEAN;
  has_conflicting_snapshot_references BOOLEAN;
  has_category_duplicates BOOLEAN;
  has_duplicate_service_snapshots BOOLEAN;
  has_legacy_configuration_reference BOOLEAN;
  has_unresolved_configuration_reference BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'cobros'
      AND column_name = 'cita_id'
  ) INTO has_legacy_appointment_columns;

  UPDATE cobros AS payment
  SET es_grupal = EXISTS (
    SELECT 1 FROM asignaciones_cobro WHERE cobro_id = payment.id
  );

  IF has_legacy_appointment_columns THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1
        FROM cobros AS payment
        JOIN LATERAL (
          SELECT cita_id_snapshot
          FROM asignaciones_cobro
          WHERE cobro_id = payment.id
          ORDER BY sort_order
          LIMIT 1
        ) AS first_allocation ON TRUE
        WHERE COALESCE(payment.cita_id_snapshot, payment.cita_id) IS NOT NULL
          AND COALESCE(payment.cita_id_snapshot, payment.cita_id)
              IS DISTINCT FROM first_allocation.cita_id_snapshot
      )
    $query$ INTO has_conflicting_payment_links;

    IF has_conflicting_payment_links THEN
      RAISE EXCEPTION 'No se pueden normalizar cobros: el vínculo individual contradice las asignaciones existentes.';
    END IF;

    EXECUTE $query$
      INSERT INTO asignaciones_cobro
        (cobro_id, cita_id, cita_id_snapshot, sort_order, monto)
      SELECT payment.id,
             payment.cita_id,
             COALESCE(payment.cita_id_snapshot, payment.cita_id),
             0,
             payment.monto
      FROM cobros AS payment
      WHERE COALESCE(payment.cita_id_snapshot, payment.cita_id) IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM asignaciones_cobro
          WHERE cobro_id = payment.id
        )
    $query$;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM asignaciones_cobro
    GROUP BY cobro_id, cita_id_snapshot
    HAVING COUNT(*) > 1
  ) INTO has_duplicate_allocations;

  IF has_duplicate_allocations THEN
    RAISE EXCEPTION 'No se pueden normalizar asignaciones: hay citas repetidas dentro de un mismo cobro.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM asignaciones_cobro
    WHERE cita_id IS NOT NULL AND cita_id <> cita_id_snapshot
  ) INTO has_conflicting_snapshot_references;

  IF has_conflicting_snapshot_references THEN
    RAISE EXCEPTION 'No se pueden normalizar asignaciones: la cita vigente contradice su snapshot histórico.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM cita_servicios
    WHERE servicio_id IS NOT NULL AND servicio_id <> servicio_id_snapshot
  ) INTO has_conflicting_snapshot_references;

  IF has_conflicting_snapshot_references THEN
    RAISE EXCEPTION 'No se pueden normalizar servicios de cita: el servicio vigente contradice su snapshot.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM cita_servicios
    GROUP BY cita_id, servicio_id_snapshot
    HAVING COUNT(*) > 1
  ) INTO has_duplicate_service_snapshots;

  IF has_duplicate_service_snapshots THEN
    RAISE EXCEPTION 'No se pueden normalizar servicios de cita: hay snapshots repetidos dentro de la misma cita.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM categorias_gastos
    GROUP BY lower(regexp_replace(normalize(nombre, NFKC), '^[[:space:]]+|[[:space:]]+$', '', 'g'))
    HAVING COUNT(*) > 1
  ) INTO has_category_duplicates;

  IF has_category_duplicates THEN
    RAISE EXCEPTION 'No se pueden imponer nombres únicos: hay categorías duplicadas ignorando mayúsculas y espacios exteriores.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'deducciones_apartado'
      AND column_name = 'configuracion_id'
  ) INTO has_legacy_configuration_reference;

  IF has_legacy_configuration_reference THEN
    EXECUTE $query$
      UPDATE deducciones_apartado AS deduction
      SET configuracion_version_id = deduction.configuracion_id
      FROM configuraciones_apartado AS configuration
      WHERE configuration.apartado_id = deduction.apartado_id
        AND configuration.id = deduction.configuracion_id
        AND configuration.id <> deduction.apartado_id
    $query$;

    EXECUTE $query$
      UPDATE deducciones_apartado
      SET configuracion_es_base = TRUE
      WHERE configuracion_id = apartado_id
    $query$;

    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1
        FROM deducciones_apartado
        WHERE configuracion_id IS NOT NULL
          AND NOT configuracion_es_base
          AND configuracion_version_id IS NULL
      )
    $query$ INTO has_unresolved_configuration_reference;

    IF has_unresolved_configuration_reference THEN
      RAISE EXCEPTION 'No se pueden normalizar deducciones: hay ids de configuración sin apartado o versión histórica correspondiente.';
    END IF;

    SET CONSTRAINTS ALL IMMEDIATE;
    ALTER TABLE deducciones_apartado DROP COLUMN configuracion_id;
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'otros_gastos'
      AND column_name = 'fecha'
  ) THEN
    UPDATE otros_gastos
    SET fecha_ocurrencia = COALESCE(fecha_ocurrencia, fecha);
  END IF;

  IF EXISTS (SELECT 1 FROM otros_gastos WHERE fecha_ocurrencia IS NULL) THEN
    RAISE EXCEPTION 'No se puede normalizar otros_gastos: hay registros sin fecha de ocurrencia.';
  END IF;

  ALTER TABLE otros_gastos
    ALTER COLUMN fecha_ocurrencia SET NOT NULL,
    DROP COLUMN IF EXISTS fecha;
END
$$;

ALTER TABLE cobros
  DROP COLUMN IF EXISTS cita_id,
  DROP COLUMN IF EXISTS cita_id_snapshot;

ALTER TABLE cita_servicios
  DROP CONSTRAINT IF EXISTS cita_servicios_cita_id_servicio_id_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'configuraciones_apartado'::regclass
      AND conname = 'uq_configuraciones_apartado_id'
  ) THEN
    ALTER TABLE configuraciones_apartado
      ADD CONSTRAINT uq_configuraciones_apartado_id UNIQUE (apartado_id, id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'deducciones_apartado'::regclass
      AND conname = 'fk_deducciones_configuracion_version'
  ) THEN
    ALTER TABLE deducciones_apartado
      ADD CONSTRAINT fk_deducciones_configuracion_version
      FOREIGN KEY (apartado_id, configuracion_version_id)
      REFERENCES configuraciones_apartado(apartado_id, id)
      DEFERRABLE INITIALLY DEFERRED;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'deducciones_apartado'::regclass
      AND conname = 'ck_deducciones_configuracion_source'
  ) THEN
    ALTER TABLE deducciones_apartado
      ADD CONSTRAINT ck_deducciones_configuracion_source
      CHECK (NOT configuracion_es_base OR configuracion_version_id IS NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'asignaciones_cobro'::regclass
      AND conname = 'uq_asignaciones_cobro_cita'
  ) THEN
    ALTER TABLE asignaciones_cobro
      ADD CONSTRAINT uq_asignaciones_cobro_cita UNIQUE (cobro_id, cita_id_snapshot);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'asignaciones_cobro'::regclass
      AND conname = 'ck_asignaciones_cobro_snapshot'
  ) THEN
    ALTER TABLE asignaciones_cobro
      ADD CONSTRAINT ck_asignaciones_cobro_snapshot
      CHECK (cita_id IS NULL OR cita_id = cita_id_snapshot);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'cita_servicios'::regclass
      AND conname = 'uq_cita_servicios_snapshot'
  ) THEN
    ALTER TABLE cita_servicios
      ADD CONSTRAINT uq_cita_servicios_snapshot UNIQUE (cita_id, servicio_id_snapshot);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'cita_servicios'::regclass
      AND conname = 'ck_cita_servicios_snapshot'
  ) THEN
    ALTER TABLE cita_servicios
      ADD CONSTRAINT ck_cita_servicios_snapshot
      CHECK (servicio_id IS NULL OR servicio_id = servicio_id_snapshot);
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categorias_gastos_nombre_normalizado
  ON categorias_gastos (
    lower(regexp_replace(normalize(nombre, NFKC), '^[[:space:]]+|[[:space:]]+$', '', 'g'))
  );

CREATE INDEX IF NOT EXISTS idx_asignaciones_cobro_cita
  ON asignaciones_cobro(cita_id);
CREATE INDEX IF NOT EXISTS idx_asignaciones_cobro_snapshot
  ON asignaciones_cobro(cita_id_snapshot);
CREATE INDEX IF NOT EXISTS idx_cobros_origen
  ON cobros(cobro_origen_id);
CREATE INDEX IF NOT EXISTS idx_citas_serie
  ON citas(serie_id);
CREATE INDEX IF NOT EXISTS idx_paciente_servicios_servicio
  ON paciente_servicios(servicio_id);
CREATE INDEX IF NOT EXISTS idx_cita_servicios_servicio
  ON cita_servicios(servicio_id);
CREATE INDEX IF NOT EXISTS idx_gastos_recurrentes_categoria
  ON gastos_recurrentes(categoria_id);
CREATE INDEX IF NOT EXISTS idx_otros_gastos_categoria
  ON otros_gastos(categoria_id);
CREATE INDEX IF NOT EXISTS idx_otros_gastos_recurrente
  ON otros_gastos(gasto_recurrente_id);
CREATE INDEX IF NOT EXISTS idx_deducciones_configuracion
  ON deducciones_apartado(apartado_id, configuracion_version_id);
CREATE INDEX IF NOT EXISTS idx_otros_gastos_fecha_pago
  ON otros_gastos(fecha_pago);
CREATE INDEX IF NOT EXISTS idx_otros_gastos_fecha_ocurrencia
  ON otros_gastos(fecha_ocurrencia);

CREATE OR REPLACE FUNCTION validate_payment_allocations(payment_identifier TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  payment_amount BIGINT;
  grouped_payment BOOLEAN;
  allocation_count BIGINT;
  allocation_total NUMERIC;
  allocation_signs_match BOOLEAN;
BEGIN
  SELECT monto, es_grupal
  INTO payment_amount, grouped_payment
  FROM cobros
  WHERE id = payment_identifier;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT COUNT(*), COALESCE(SUM(monto), 0),
         COALESCE(BOOL_AND(SIGN(monto) = SIGN(payment_amount)), TRUE)
  INTO allocation_count, allocation_total, allocation_signs_match
  FROM asignaciones_cobro
  WHERE cobro_id = payment_identifier;

  IF grouped_payment AND allocation_count = 0 THEN
    RAISE EXCEPTION 'Un cobro grupal debe tener al menos una asignación.'
      USING ERRCODE = '23514';
  END IF;
  IF NOT grouped_payment AND allocation_count > 1 THEN
    RAISE EXCEPTION 'Un cobro individual no puede tener varias asignaciones.'
      USING ERRCODE = '23514';
  END IF;
  IF allocation_count > 0 AND allocation_total <> payment_amount THEN
    RAISE EXCEPTION 'La suma de asignaciones debe coincidir con el monto del cobro.'
      USING ERRCODE = '23514';
  END IF;
  IF NOT allocation_signs_match THEN
    RAISE EXCEPTION 'Los signos de las asignaciones deben coincidir con el monto del cobro.'
      USING ERRCODE = '23514';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION validate_payment_row_allocations()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    PERFORM validate_payment_allocations(NEW.id);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION validate_payment_allocation_rows()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM validate_payment_allocations(OLD.cobro_id);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM validate_payment_allocations(NEW.cobro_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_cobros_allocation_integrity ON cobros;
CREATE CONSTRAINT TRIGGER trg_cobros_allocation_integrity
  AFTER INSERT OR UPDATE ON cobros
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION validate_payment_row_allocations();

DROP TRIGGER IF EXISTS trg_asignaciones_cobro_integrity ON asignaciones_cobro;
CREATE CONSTRAINT TRIGGER trg_asignaciones_cobro_integrity
  AFTER INSERT OR UPDATE OR DELETE ON asignaciones_cobro
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION validate_payment_allocation_rows();
