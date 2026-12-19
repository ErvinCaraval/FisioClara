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
