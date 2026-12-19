DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM otros_gastos AS expense
    JOIN gastos_recurrentes_ocurrencias AS occurrence
      ON occurrence.gasto_id = expense.id
    WHERE occurrence.gasto_recurrente_id IS DISTINCT FROM expense.gasto_recurrente_id
       OR occurrence.fecha IS DISTINCT FROM expense.fecha_programada
  ) THEN
    RAISE EXCEPTION
      'Un gasto recurrente contradice su ocurrencia registrada; no se eliminarán las referencias duplicadas.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM otros_gastos AS expense
    JOIN gastos_recurrentes_ocurrencias AS occurrence
      ON occurrence.gasto_recurrente_id = expense.gasto_recurrente_id
     AND occurrence.fecha = expense.fecha_programada
    WHERE occurrence.gasto_id IS NOT NULL
      AND occurrence.gasto_id <> expense.id
  ) THEN
    RAISE EXCEPTION
      'Una ocurrencia recurrente ya está vinculada a otro gasto; requiere reconciliación explícita.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM otros_gastos
    WHERE (gasto_recurrente_id IS NULL) <> (fecha_programada IS NULL)
  ) THEN
    RAISE EXCEPTION
      'Hay gastos con una referencia incompleta a una ocurrencia recurrente.';
  END IF;
END;
$$;

INSERT INTO gastos_recurrentes_ocurrencias
  (gasto_recurrente_id, fecha, gasto_id, omitida)
SELECT gasto_recurrente_id, fecha_programada, id, FALSE
FROM otros_gastos
WHERE gasto_recurrente_id IS NOT NULL
  AND fecha_programada IS NOT NULL
ON CONFLICT (gasto_recurrente_id, fecha) DO UPDATE
SET gasto_id = EXCLUDED.gasto_id,
    omitida = FALSE
WHERE gastos_recurrentes_ocurrencias.gasto_id IS NULL
   OR gastos_recurrentes_ocurrencias.gasto_id = EXCLUDED.gasto_id;

DROP INDEX IF EXISTS uq_otros_gastos_recurrentes_fecha;
DROP INDEX IF EXISTS idx_otros_gastos_recurrente;

ALTER TABLE otros_gastos
  DROP CONSTRAINT IF EXISTS ck_otros_gastos_programados,
  DROP CONSTRAINT IF EXISTS fk_otros_gastos_recurrentes,
  DROP COLUMN IF EXISTS gasto_recurrente_id,
  DROP COLUMN IF EXISTS fecha_programada;
