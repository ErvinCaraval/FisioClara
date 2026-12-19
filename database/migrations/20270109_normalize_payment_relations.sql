DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM cobros
    WHERE es_devolucion IS DISTINCT FROM (monto < 0)
       OR (monto < 0 AND cobro_origen_id IS NULL)
       OR (monto > 0 AND cobro_origen_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION
      'Los cobros contienen indicadores de devolución incompatibles con el signo o el cobro de origen.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM asignaciones_cobro AS allocation
    JOIN cobros AS payment ON payment.id = allocation.cobro_id
    WHERE allocation.monto IS DISTINCT FROM payment.monto
  ) THEN
    RAISE EXCEPTION
      'Una asignación de cobro no coincide con el importe del cobro; no se eliminará el valor histórico.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM asignaciones_cobro
    GROUP BY cobro_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Hay varios vínculos de cita para un cobro; no se puede normalizar la relación a uno-a-cero/uno.';
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_cobros_allocation_integrity ON cobros;
DROP TRIGGER IF EXISTS trg_asignaciones_cobro_integrity ON asignaciones_cobro;
DROP FUNCTION IF EXISTS validate_payment_row_allocations();
DROP FUNCTION IF EXISTS validate_payment_allocation_rows();
DROP FUNCTION IF EXISTS validate_payment_allocations(TEXT);

ALTER TABLE asignaciones_cobro
  DROP CONSTRAINT IF EXISTS uq_asignaciones_cobro_cita,
  DROP CONSTRAINT IF EXISTS asignaciones_cobro_pkey,
  DROP COLUMN sort_order,
  DROP COLUMN monto,
  ADD PRIMARY KEY (cobro_id);

ALTER TABLE cobros
  DROP CONSTRAINT IF EXISTS ck_cobros_origen_por_tipo,
  DROP CONSTRAINT IF EXISTS cobros_check,
  ADD CONSTRAINT ck_cobros_refund_direction
    CHECK (
      (monto < 0 AND cobro_origen_id IS NOT NULL)
      OR (monto > 0 AND cobro_origen_id IS NULL)
    ),
  DROP COLUMN es_devolucion;
