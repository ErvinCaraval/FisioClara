CREATE OR REPLACE FUNCTION prevent_appointments_in_closed_periods()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  appointment_previously_stored BOOLEAN := FALSE;
BEGIN
  IF to_regclass('pg_temp.citas_estado_previo') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM pg_temp.citas_estado_previo
      WHERE id = NEW.id
        AND fecha = NEW.fecha
    ) INTO appointment_previously_stored;
  END IF;

  IF appointment_previously_stored THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM periodos_financieros
    WHERE estado = 'cerrado'
      AND NEW.fecha BETWEEN fecha_inicio AND fecha_fin
  ) THEN
    RAISE EXCEPTION 'No se pueden guardar citas nuevas dentro de un período cerrado.'
      USING ERRCODE = '23514',
            CONSTRAINT = 'ck_citas_closed_period';
  END IF;

  RETURN NEW;
END;
$$;
