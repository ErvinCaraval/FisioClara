CREATE OR REPLACE FUNCTION prevent_early_financial_period_closures()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.estado <> 'cerrado' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.estado = 'cerrado' THEN
    RETURN NEW;
  END IF;

  IF NEW.fecha_fin > (NOW() AT TIME ZONE 'America/Bogota')::date THEN
    RAISE EXCEPTION 'No se puede cerrar un período financiero antes de que termine.'
      USING ERRCODE = '23514',
            CONSTRAINT = 'ck_periodos_financieros_close_after_end';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_periodos_financieros_close_after_end'
      AND tgrelid = 'periodos_financieros'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER trg_periodos_financieros_close_after_end
      BEFORE INSERT OR UPDATE OF estado ON periodos_financieros
      FOR EACH ROW
      EXECUTE FUNCTION prevent_early_financial_period_closures();
  END IF;
END;
$$;
