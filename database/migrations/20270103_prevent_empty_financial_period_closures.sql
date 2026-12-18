CREATE OR REPLACE FUNCTION prevent_empty_financial_period_closure()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.estado = OLD.estado THEN
    RETURN NULL;
  END IF;

  IF NEW.estado <> 'cerrado' THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM cobros
    WHERE periodo_id = NEW.id
       OR (
         periodo_id IS NULL
         AND fecha BETWEEN NEW.fecha_inicio AND NEW.fecha_fin
       )
  ) OR EXISTS (
    SELECT 1
    FROM otros_gastos
    WHERE periodo_id = NEW.id
       OR (
         periodo_id IS NULL
         AND (
           CASE
             WHEN estado_pago = 'pendiente' THEN fecha_ocurrencia
             ELSE COALESCE(fecha_pago, fecha_ocurrencia)
           END
         ) BETWEEN NEW.fecha_inicio AND NEW.fecha_fin
       )
  ) OR EXISTS (
    SELECT 1
    FROM entregas_apartado
    WHERE periodo_id = NEW.id
       OR (
         periodo_id IS NULL
         AND fecha BETWEEN NEW.fecha_inicio AND NEW.fecha_fin
       )
  ) THEN
    RETURN NULL;
  END IF;

  RAISE EXCEPTION 'No se puede cerrar un período vacío. Registra un cobro, gasto o aporte primero.'
    USING ERRCODE = '23514',
          CONSTRAINT = 'ck_periodos_financieros_nonempty_close';
END;
$$;

CREATE CONSTRAINT TRIGGER trg_periodos_financieros_nonempty_close
AFTER INSERT OR UPDATE ON periodos_financieros
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION prevent_empty_financial_period_closure();
