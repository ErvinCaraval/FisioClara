ALTER TABLE entregas_apartado
  ADD COLUMN IF NOT EXISTS periodo_id TEXT
    REFERENCES periodos_financieros(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS nombre_regla_snapshot TEXT;

UPDATE entregas_apartado AS entrega
SET nombre_regla_snapshot = apartado.nombre
FROM apartados AS apartado
WHERE entrega.apartado_id = apartado.id
  AND entrega.nombre_regla_snapshot IS NULL;

ALTER TABLE entregas_apartado
  ALTER COLUMN nombre_regla_snapshot SET NOT NULL;

WITH periodos_coincidentes AS (
  SELECT entrega.id, MIN(periodo.id) AS periodo_id
  FROM entregas_apartado AS entrega
  JOIN periodos_financieros AS periodo
    ON periodo.estado = 'cerrado'
   AND entrega.fecha BETWEEN periodo.fecha_inicio AND periodo.fecha_fin
  WHERE entrega.periodo_id IS NULL
  GROUP BY entrega.id
  HAVING COUNT(*) = 1
)
UPDATE entregas_apartado AS entrega
SET periodo_id = periodos_coincidentes.periodo_id
FROM periodos_coincidentes
WHERE entrega.id = periodos_coincidentes.id;

CREATE INDEX IF NOT EXISTS idx_entregas_apartado_periodo
  ON entregas_apartado(periodo_id);
