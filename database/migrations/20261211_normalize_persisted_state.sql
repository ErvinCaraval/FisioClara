ALTER TABLE app_state_meta
  ADD COLUMN IF NOT EXISTS demo_data_version INTEGER NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS state_schema_version INTEGER NOT NULL DEFAULT 6;

DO $$
DECLARE
  has_legacy_meta BOOLEAN;
  has_unknown_meta BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_name = 'meta_attributes'
  ) INTO has_legacy_meta;

  IF has_legacy_meta THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1 FROM meta_attributes
        WHERE meta_key NOT IN ('demoDataVersion', 'schemaVersion')
           OR jsonb_typeof(meta_value) IS DISTINCT FROM 'number'
      )
    $query$ INTO has_unknown_meta;

    IF has_unknown_meta THEN
      RAISE EXCEPTION 'No se puede normalizar meta_attributes: hay claves o valores no reconocidos.';
    END IF;

    EXECUTE $query$
      UPDATE app_state_meta
      SET demo_data_version = COALESCE((
            SELECT (meta_value #>> '{}')::INTEGER
            FROM meta_attributes WHERE meta_key = 'demoDataVersion'
          ), demo_data_version),
          state_schema_version = COALESCE((
            SELECT (meta_value #>> '{}')::INTEGER
            FROM meta_attributes WHERE meta_key = 'schemaVersion'
          ), state_schema_version)
      WHERE id = 1
    $query$;
    DROP TABLE meta_attributes;
  END IF;
END
$$;

DO $$
DECLARE
  has_unknown_settings BOOLEAN;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'application_settings'
      AND column_name = 'extra'
  ) THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1 FROM application_settings
        WHERE extra <> '{}'::jsonb OR selector_extra <> '{}'::jsonb
      )
    $query$ INTO has_unknown_settings;

    IF has_unknown_settings THEN
      RAISE EXCEPTION 'No se puede normalizar application_settings: hay atributos adicionales sin modelo.';
    END IF;

    ALTER TABLE application_settings
      DROP COLUMN extra,
      DROP COLUMN selector_extra;
  END IF;
END
$$;

DO $$
DECLARE
  has_unknown_periodicity BOOLEAN;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'periodicidades'
      AND column_name = 'extra'
  ) THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1 FROM periodicidades WHERE extra <> '{}'::jsonb
      )
    $query$ INTO has_unknown_periodicity;

    IF has_unknown_periodicity THEN
      RAISE EXCEPTION 'No se puede normalizar periodicidades: hay atributos adicionales sin modelo.';
    END IF;

    ALTER TABLE periodicidades DROP COLUMN extra;
  END IF;
END
$$;

DO $$
DECLARE
  has_unknown_series BOOLEAN;
  has_invalid_days BOOLEAN;
  has_rule_column BOOLEAN;
BEGIN
  ALTER TABLE series_citas
    ADD COLUMN IF NOT EXISTS fecha_inicio DATE,
    ADD COLUMN IF NOT EXISTS frecuencia_semanas SMALLINT,
    ADD COLUMN IF NOT EXISTS fin_tipo TEXT,
    ADD COLUMN IF NOT EXISTS fin_cantidad SMALLINT,
    ADD COLUMN IF NOT EXISTS fin_fecha DATE;

  CREATE TABLE IF NOT EXISTS serie_cita_dias (
    serie_id TEXT NOT NULL REFERENCES series_citas(id) ON DELETE CASCADE,
    dia_semana SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
    PRIMARY KEY (serie_id, dia_semana)
  );

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'series_citas'
      AND column_name = 'regla'
  ) INTO has_rule_column;

  IF has_rule_column THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1
        FROM series_citas
        WHERE jsonb_typeof(regla) IS DISTINCT FROM 'object'
           OR regla - ARRAY['fechaInicio', 'frecuenciaSemanas', 'diasSemana', 'fin'] <> '{}'::jsonb
           OR jsonb_typeof(regla -> 'fin') IS DISTINCT FROM 'object'
           OR (regla -> 'fin') - ARRAY['tipo', 'cantidad', 'fecha'] <> '{}'::jsonb
           OR regla ->> 'fechaInicio' IS NULL
           OR (regla ->> 'frecuenciaSemanas') !~ '^[1-4]$'
           OR jsonb_typeof(regla -> 'diasSemana') IS DISTINCT FROM 'array'
           OR regla -> 'fin' ->> 'tipo' NOT IN ('cantidad', 'fecha')
      )
    $query$ INTO has_unknown_series;

    IF has_unknown_series THEN
      RAISE EXCEPTION 'No se puede normalizar series_citas: hay reglas inválidas o campos no reconocidos.';
    END IF;

    EXECUTE $query$
      SELECT
        EXISTS (
          SELECT 1 FROM series_citas
          WHERE jsonb_array_length(regla -> 'diasSemana') = 0
        )
        OR EXISTS (
          SELECT series.id
          FROM series_citas AS series
          CROSS JOIN LATERAL jsonb_array_elements_text(series.regla -> 'diasSemana') AS day(value)
          GROUP BY series.id
          HAVING BOOL_OR(day.value !~ '^[0-6]$')
              OR COUNT(*) <> COUNT(DISTINCT day.value)
        )
    $query$ INTO has_invalid_days;

    IF has_invalid_days THEN
      RAISE EXCEPTION 'No se puede normalizar series_citas: los días de repetición están vacíos, duplicados o fuera de rango.';
    END IF;

    EXECUTE $query$
      UPDATE series_citas
      SET fecha_inicio = (regla ->> 'fechaInicio')::DATE,
          frecuencia_semanas = (regla ->> 'frecuenciaSemanas')::SMALLINT,
          fin_tipo = regla -> 'fin' ->> 'tipo',
          fin_cantidad = CASE
            WHEN regla -> 'fin' ->> 'tipo' = 'cantidad'
            THEN (regla -> 'fin' ->> 'cantidad')::SMALLINT
            ELSE NULL
          END,
          fin_fecha = CASE
            WHEN regla -> 'fin' ->> 'tipo' = 'fecha'
            THEN (regla -> 'fin' ->> 'fecha')::DATE
            ELSE NULL
          END
    $query$;

    EXECUTE $query$
      INSERT INTO serie_cita_dias (serie_id, dia_semana)
      SELECT series.id, day.value::SMALLINT
      FROM series_citas AS series
      CROSS JOIN LATERAL jsonb_array_elements_text(series.regla -> 'diasSemana') AS day(value)
      ON CONFLICT (serie_id, dia_semana) DO NOTHING
    $query$;

    SET CONSTRAINTS ALL IMMEDIATE;
    EXECUTE $query$ALTER TABLE series_citas DROP COLUMN regla$query$;
  END IF;

  IF EXISTS (
    SELECT 1 FROM series_citas
    WHERE fecha_inicio IS NULL
       OR frecuencia_semanas IS NULL
       OR fin_tipo IS NULL
       OR (fin_tipo = 'cantidad' AND (fin_cantidad IS NULL OR fin_fecha IS NOT NULL))
       OR (fin_tipo = 'fecha' AND (fin_fecha IS NULL OR fin_cantidad IS NOT NULL))
  ) THEN
    RAISE EXCEPTION 'No se puede normalizar series_citas: falta información obligatoria.';
  END IF;

  ALTER TABLE series_citas
    ALTER COLUMN fecha_inicio SET NOT NULL,
    ALTER COLUMN frecuencia_semanas SET NOT NULL,
    ALTER COLUMN fin_tipo SET NOT NULL;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'series_citas'::regclass
      AND conname = 'ck_series_citas_frecuencia'
  ) THEN
    ALTER TABLE series_citas
      ADD CONSTRAINT ck_series_citas_frecuencia
      CHECK (frecuencia_semanas BETWEEN 1 AND 4);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'series_citas'::regclass
      AND conname = 'ck_series_citas_finalizacion'
  ) THEN
    ALTER TABLE series_citas
      ADD CONSTRAINT ck_series_citas_finalizacion
      CHECK (
        (fin_tipo = 'cantidad' AND fin_cantidad BETWEEN 2 AND 365 AND fin_fecha IS NULL) OR
        (fin_tipo = 'fecha' AND fin_cantidad IS NULL AND fin_fecha >= fecha_inicio)
      );
  END IF;
END
$$;

ALTER TABLE historial_gastos_recurrentes
  ADD COLUMN IF NOT EXISTS nombre_anterior TEXT,
  ADD COLUMN IF NOT EXISTS categoria_anterior TEXT,
  ADD COLUMN IF NOT EXISTS descripcion_anterior TEXT,
  ADD COLUMN IF NOT EXISTS tipo_importe_anterior TEXT;

DO $$
DECLARE
  has_extra BOOLEAN;
  has_unknown_history BOOLEAN;
  has_extra_config BOOLEAN;
  has_unknown_config BOOLEAN;
  has_extra_deduction BOOLEAN;
  has_unknown_deduction BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'historial_gastos_recurrentes'
      AND column_name = 'extra'
  ) INTO has_extra;

  IF has_extra THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1 FROM historial_gastos_recurrentes
        WHERE jsonb_typeof(extra) IS DISTINCT FROM 'object'
           OR extra - ARRAY[
             'nombreAnterior', 'categoriaAnterior', 'descripcionAnterior', 'tipoImporteAnterior'
           ] <> '{}'::jsonb
      )
    $query$ INTO has_unknown_history;

    IF has_unknown_history THEN
      RAISE EXCEPTION 'No se puede normalizar historial_gastos_recurrentes: hay campos históricos no reconocidos.';
    END IF;

    EXECUTE $query$
      UPDATE historial_gastos_recurrentes
      SET nombre_anterior = extra ->> 'nombreAnterior',
          categoria_anterior = extra ->> 'categoriaAnterior',
          descripcion_anterior = extra ->> 'descripcionAnterior',
          tipo_importe_anterior = extra ->> 'tipoImporteAnterior'
    $query$;
    ALTER TABLE historial_gastos_recurrentes DROP COLUMN extra;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'historial_gastos_recurrentes'::regclass
      AND conname = 'ck_historial_tipo_importe'
  ) THEN
    ALTER TABLE historial_gastos_recurrentes
      ADD CONSTRAINT ck_historial_tipo_importe
      CHECK (
        tipo_importe_anterior IS NULL OR tipo_importe_anterior IN ('fijo', 'variable')
      );
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'configuraciones_apartado'
      AND column_name = 'extra'
  ) INTO has_extra_config;

  IF has_extra_config THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1 FROM configuraciones_apartado WHERE extra <> '{}'::jsonb
      )
    $query$ INTO has_unknown_config;

    IF has_unknown_config THEN
      RAISE EXCEPTION 'No se puede normalizar configuraciones_apartado: hay campos sin modelo.';
    END IF;

    ALTER TABLE configuraciones_apartado DROP COLUMN extra;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'deducciones_apartado'
      AND column_name = 'extra'
  ) INTO has_extra_deduction;

  IF has_extra_deduction THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1 FROM deducciones_apartado WHERE extra <> '{}'::jsonb
      )
    $query$ INTO has_unknown_deduction;

    IF has_unknown_deduction THEN
      RAISE EXCEPTION 'No se puede normalizar deducciones_apartado: hay campos sin modelo.';
    END IF;

    ALTER TABLE deducciones_apartado DROP COLUMN extra;
  END IF;
END
$$;

ALTER TABLE otros_gastos
  ADD COLUMN IF NOT EXISTS gasto_recurrente_id TEXT,
  ADD COLUMN IF NOT EXISTS obligacion_fecha DATE;

DO $$
DECLARE
  has_obligation_id BOOLEAN;
  has_invalid_obligation BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'otros_gastos'
      AND column_name = 'obligacion_id'
  ) INTO has_obligation_id;

  IF has_obligation_id THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1
        FROM otros_gastos AS expense
        LEFT JOIN LATERAL regexp_match(
          expense.obligacion_id,
          '^obg_(.+)_([0-9]{4}-[0-9]{2}-[0-9]{2})$'
        ) AS parsed(parts) ON TRUE
        LEFT JOIN gastos_recurrentes AS recurring
          ON recurring.id = parsed.parts[1]
        WHERE expense.obligacion_id IS NOT NULL
          AND (parsed.parts IS NULL OR recurring.id IS NULL)
      )
    $query$ INTO has_invalid_obligation;

    IF has_invalid_obligation THEN
      RAISE EXCEPTION 'No se pueden normalizar los pagos de obligaciones: hay vínculos sin recurrencia o fecha válida.';
    END IF;

    EXECUTE $query$
      UPDATE otros_gastos
      SET gasto_recurrente_id =
            (regexp_match(obligacion_id, '^obg_(.+)_([0-9]{4}-[0-9]{2}-[0-9]{2})$'))[1],
          obligacion_fecha =
            ((regexp_match(obligacion_id, '^obg_(.+)_([0-9]{4}-[0-9]{2}-[0-9]{2})$'))[2])::DATE
      WHERE obligacion_id IS NOT NULL
    $query$;

    ALTER TABLE otros_gastos DROP COLUMN obligacion_id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM otros_gastos
    WHERE (gasto_recurrente_id IS NULL) <> (obligacion_fecha IS NULL)
  ) THEN
    RAISE EXCEPTION 'No se pueden normalizar los pagos de obligaciones: falta la recurrencia o su fecha.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'otros_gastos'::regclass
      AND conname = 'fk_otros_gastos_recurrentes'
  ) THEN
    ALTER TABLE otros_gastos
      ADD CONSTRAINT fk_otros_gastos_recurrentes
      FOREIGN KEY (gasto_recurrente_id) REFERENCES gastos_recurrentes(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'otros_gastos'::regclass
      AND conname = 'ck_otros_gastos_obligacion'
  ) THEN
    ALTER TABLE otros_gastos
      ADD CONSTRAINT ck_otros_gastos_obligacion
      CHECK (
        (gasto_recurrente_id IS NULL AND obligacion_fecha IS NULL) OR
        (gasto_recurrente_id IS NOT NULL AND obligacion_fecha IS NOT NULL)
      );
  END IF;
END
$$;

DO $$
DECLARE
  has_group_flag BOOLEAN;
  has_legacy_payment_link BOOLEAN;
  has_invalid_group BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'cobros'
      AND column_name = 'es_grupal'
  ) INTO has_group_flag;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'cobros'
      AND column_name IN ('cita_id', 'cita_id_snapshot')
  ) INTO has_legacy_payment_link;

  IF has_group_flag AND has_legacy_payment_link THEN
    EXECUTE $query$
      SELECT EXISTS (
        SELECT 1
        FROM cobros AS payment
        LEFT JOIN LATERAL (
          SELECT COUNT(*) AS allocation_count,
                 (ARRAY_AGG(cita_id_snapshot ORDER BY sort_order))[1] AS first_appointment_id
          FROM asignaciones_cobro
          WHERE cobro_id = payment.id
        ) AS allocations ON TRUE
        WHERE payment.es_grupal <> (allocations.allocation_count > 0)
           OR (
             payment.es_grupal
             AND payment.cita_id_snapshot IS NOT NULL
             AND payment.cita_id_snapshot IS DISTINCT FROM allocations.first_appointment_id
           )
      )
    $query$ INTO has_invalid_group;

    IF has_invalid_group THEN
      RAISE EXCEPTION 'No se puede normalizar cobros: el indicador de cobro agrupado no coincide con sus asignaciones.';
    END IF;

    ALTER TABLE cobros DROP COLUMN es_grupal;
  END IF;
END
$$;

DO $$
DECLARE
  has_records BOOLEAN;
BEGIN
  IF to_regclass(format('%I.%I', current_schema(), 'recordatorios')) IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM recordatorios)' INTO has_records;
    IF has_records THEN
      RAISE EXCEPTION 'No se puede retirar recordatorios: hay registros que necesitan un modelo explícito.';
    END IF;
    DROP TABLE recordatorios;
  END IF;

  IF to_regclass(format('%I.%I', current_schema(), 'obligaciones')) IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM obligaciones)' INTO has_records;
    IF has_records THEN
      RAISE EXCEPTION 'No se puede retirar obligaciones: hay registros que necesitan un modelo explícito.';
    END IF;
    DROP TABLE obligaciones;
  END IF;
END
$$;
