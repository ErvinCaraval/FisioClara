DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM cobros AS grouped
    JOIN cobros AS refund
      ON refund.cobro_origen_id = grouped.id
     AND refund.es_devolucion
    WHERE grouped.es_grupal
  ) THEN
    RAISE EXCEPTION
      'No se pueden individualizar cobros grupales con devoluciones asociadas sin revisar la asignación del reembolso.';
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_cobros_allocation_integrity ON cobros;
DROP TRIGGER IF EXISTS trg_asignaciones_cobro_integrity ON asignaciones_cobro;

CREATE TEMP TABLE grouped_payment_allocations ON COMMIT DROP AS
SELECT
  payment.id AS payment_id,
  payment.sort_order AS payment_sort_order,
  payment.fecha,
  payment.medio,
  payment.pagador,
  payment.nota,
  allocation.cita_id,
  allocation.cita_id_snapshot,
  allocation.monto,
  allocation.sort_order AS allocation_sort_order,
  ROW_NUMBER() OVER (
    PARTITION BY payment.id
    ORDER BY allocation.sort_order
  ) AS allocation_number
FROM cobros AS payment
JOIN asignaciones_cobro AS allocation ON allocation.cobro_id = payment.id
WHERE payment.es_grupal;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM grouped_payment_allocations AS allocation
    JOIN cobros AS existing
      ON existing.id = allocation.payment_id || '_individual_' || allocation.allocation_number::TEXT
    WHERE allocation.allocation_number > 1
  ) THEN
    RAISE EXCEPTION 'No se pueden generar ids únicos al individualizar los cobros grupales.';
  END IF;
END;
$$;

UPDATE cobros AS payment
SET monto = allocation.monto,
    es_grupal = FALSE
FROM grouped_payment_allocations AS allocation
WHERE payment.id = allocation.payment_id
  AND allocation.allocation_number = 1;

UPDATE cobros
SET es_grupal = FALSE
WHERE es_grupal;

DELETE FROM asignaciones_cobro
WHERE cobro_id IN (SELECT DISTINCT payment_id FROM grouped_payment_allocations);

INSERT INTO cobros
  (id, sort_order, cobro_origen_id, fecha, monto, medio, pagador, nota, es_devolucion, es_grupal)
SELECT
  allocation.payment_id || '_individual_' || allocation.allocation_number::TEXT,
  (SELECT COALESCE(MAX(sort_order), -1) FROM cobros) +
    ROW_NUMBER() OVER (ORDER BY allocation.payment_sort_order, allocation.allocation_sort_order),
  NULL,
  allocation.fecha,
  allocation.monto,
  allocation.medio,
  allocation.pagador,
  allocation.nota,
  FALSE,
  FALSE
FROM grouped_payment_allocations AS allocation
WHERE allocation.allocation_number > 1;

INSERT INTO asignaciones_cobro
  (cobro_id, cita_id, cita_id_snapshot, sort_order, monto)
SELECT
  CASE
    WHEN allocation.allocation_number = 1 THEN allocation.payment_id
    ELSE allocation.payment_id || '_individual_' || allocation.allocation_number::TEXT
  END,
  allocation.cita_id,
  allocation.cita_id_snapshot,
  0,
  allocation.monto
FROM grouped_payment_allocations AS allocation;

CREATE OR REPLACE FUNCTION validate_payment_allocations(payment_identifier TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  payment_amount BIGINT;
  allocation_count BIGINT;
  allocation_total NUMERIC;
  allocation_signs_match BOOLEAN;
BEGIN
  SELECT monto
  INTO payment_amount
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

  IF allocation_count > 1 THEN
    RAISE EXCEPTION 'Un cobro solo puede vincularse a una cita.'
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

DO $$
DECLARE
  payment_identifier TEXT;
BEGIN
  FOR payment_identifier IN SELECT id FROM cobros LOOP
    PERFORM validate_payment_allocations(payment_identifier);
  END LOOP;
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

ALTER TABLE cobros DROP COLUMN es_grupal;

ALTER TABLE otros_gastos
  DROP CONSTRAINT IF EXISTS fk_otros_gastos_recurrentes,
  DROP CONSTRAINT IF EXISTS ck_otros_gastos_obligacion;
DROP INDEX IF EXISTS idx_otros_gastos_recurrente;
ALTER TABLE otros_gastos
  DROP COLUMN IF EXISTS gasto_recurrente_id,
  DROP COLUMN IF EXISTS obligacion_fecha;
DROP TABLE IF EXISTS historial_gastos_recurrentes;
DROP TABLE IF EXISTS gastos_recurrentes;

DELETE FROM periodicidades WHERE module_key = 'obligaciones';

UPDATE app_state_meta
SET state_schema_version = 10
WHERE state_schema_version < 10;

ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 10;
