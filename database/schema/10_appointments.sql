CREATE TABLE IF NOT EXISTS servicios (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  duracion_min INTEGER NOT NULL CHECK (duracion_min > 0 AND duracion_min < 1440),
  valor BIGINT NOT NULL CHECK (valor > 0),
  recargo_domicilio BIGINT NOT NULL DEFAULT 0 CHECK (recargo_domicilio >= 0),
  lugar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pacientes (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  iniciales TEXT NOT NULL,
  telefono TEXT NOT NULL,
  pagador TEXT NOT NULL,
  direccion TEXT NOT NULL,
  nota TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  fecha_autorizacion DATE
);

CREATE TABLE IF NOT EXISTS paciente_servicios (
  paciente_id TEXT NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  servicio_id TEXT NOT NULL REFERENCES servicios(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL,
  PRIMARY KEY (paciente_id, servicio_id),
  UNIQUE (paciente_id, sort_order)
);

CREATE TABLE IF NOT EXISTS series_citas (
  id TEXT PRIMARY KEY,
  fecha_inicio DATE NOT NULL,
  frecuencia_semanas SMALLINT NOT NULL,
  fin_tipo TEXT NOT NULL CHECK (fin_tipo IN ('cantidad', 'fecha')),
  fin_cantidad SMALLINT,
  fin_fecha DATE,
  CONSTRAINT ck_series_citas_frecuencia CHECK (frecuencia_semanas BETWEEN 1 AND 4),
  CONSTRAINT ck_series_citas_finalizacion CHECK (
    (fin_tipo = 'cantidad' AND fin_cantidad BETWEEN 2 AND 365 AND fin_fecha IS NULL) OR
    (fin_tipo = 'fecha' AND fin_cantidad IS NULL AND fin_fecha >= fecha_inicio)
  )
);

CREATE TABLE IF NOT EXISTS serie_cita_dias (
  serie_id TEXT NOT NULL REFERENCES series_citas(id) ON DELETE CASCADE,
  dia_semana SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  PRIMARY KEY (serie_id, dia_semana)
);

CREATE OR REPLACE FUNCTION enforce_series_cita_weekdays()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_series_id TEXT;
  previous_series_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'series_citas' THEN
    target_series_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
    previous_series_id := CASE WHEN TG_OP = 'UPDATE' THEN OLD.id ELSE NULL END;
  ELSE
    target_series_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.serie_id ELSE NEW.serie_id END;
    previous_series_id := CASE WHEN TG_OP = 'UPDATE' THEN OLD.serie_id ELSE NULL END;
  END IF;

  FOREACH target_series_id IN ARRAY ARRAY[target_series_id, previous_series_id]
  LOOP
    IF target_series_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM series_citas WHERE id = target_series_id)
       AND NOT EXISTS (SELECT 1 FROM serie_cita_dias WHERE serie_id = target_series_id) THEN
      RAISE EXCEPTION 'Toda serie de citas debe tener al menos un día de la semana.';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_series_citas_weekdays'
      AND tgrelid = 'series_citas'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE CONSTRAINT TRIGGER trg_series_citas_weekdays
      AFTER INSERT OR UPDATE ON series_citas
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION enforce_series_cita_weekdays();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_serie_cita_dias_weekdays'
      AND tgrelid = 'serie_cita_dias'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE CONSTRAINT TRIGGER trg_serie_cita_dias_weekdays
      AFTER INSERT OR UPDATE OR DELETE ON serie_cita_dias
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION enforce_series_cita_weekdays();
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS citas (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL UNIQUE,
  paciente_id TEXT NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  serie_id TEXT REFERENCES series_citas(id) ON DELETE SET NULL,
  fecha DATE NOT NULL,
  inicio TIME NOT NULL,
  fin TIME,
  lugar TEXT NOT NULL,
  valor BIGINT NOT NULL CHECK (valor >= 0),
  estado TEXT NOT NULL,
  nota TEXT NOT NULL,
  CHECK (fin IS NULL OR fin > inicio)
);

CREATE OR REPLACE FUNCTION prevent_appointments_in_closed_periods()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM periodos_financieros
    WHERE estado = 'cerrado'
      AND NEW.fecha BETWEEN fecha_inicio AND fecha_fin
  ) THEN
    RAISE EXCEPTION 'No se pueden guardar citas dentro de un período cerrado.'
      USING ERRCODE = '23514',
            CONSTRAINT = 'ck_citas_closed_period';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_citas_closed_periods'
      AND tgrelid = 'citas'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_citas_closed_periods
      BEFORE INSERT OR UPDATE OF fecha ON citas
      FOR EACH ROW
      EXECUTE FUNCTION prevent_appointments_in_closed_periods();
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_citas_fecha ON citas(fecha);
CREATE INDEX IF NOT EXISTS idx_citas_paciente ON citas(paciente_id);
CREATE INDEX IF NOT EXISTS idx_citas_serie ON citas(serie_id);

CREATE TABLE IF NOT EXISTS cita_servicios (
  cita_id TEXT NOT NULL REFERENCES citas(id) ON DELETE CASCADE,
  servicio_id TEXT REFERENCES servicios(id) ON DELETE SET NULL,
  servicio_id_snapshot TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  PRIMARY KEY (cita_id, sort_order),
  CONSTRAINT uq_cita_servicios_snapshot UNIQUE (cita_id, servicio_id_snapshot),
  CONSTRAINT ck_cita_servicios_snapshot
    CHECK (servicio_id IS NULL OR servicio_id = servicio_id_snapshot)
);

CREATE INDEX IF NOT EXISTS idx_paciente_servicios_servicio ON paciente_servicios(servicio_id);
CREATE INDEX IF NOT EXISTS idx_cita_servicios_servicio ON cita_servicios(servicio_id);

