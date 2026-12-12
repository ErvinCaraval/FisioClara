UPDATE deducciones_apartado
SET monto = ROUND(GREATEST(ganancia_neta::numeric, 0) * porcentaje / 100),
    ganancia_real = ganancia_neta - ROUND(GREATEST(ganancia_neta::numeric, 0) * porcentaje / 100)
WHERE tipo = 'porcentaje'
  AND porcentaje IS NOT NULL
  AND ganancia_neta IS NOT NULL;

UPDATE deducciones_apartado
SET monto = ROUND(valor_configurado),
    ganancia_real = ganancia_neta - ROUND(valor_configurado)
WHERE tipo = 'fijo'
  AND valor_configurado IS NOT NULL
  AND ganancia_neta IS NOT NULL;

ALTER TABLE deducciones_apartado
  ADD CONSTRAINT ck_deducciones_apartado_monto_calculado
    CHECK (
      tipo IS NULL
      OR (
        tipo = 'porcentaje'
        AND (
          porcentaje IS NULL
          OR ganancia_neta IS NULL
          OR monto = ROUND(GREATEST(ganancia_neta::numeric, 0) * porcentaje / 100)
        )
      )
      OR (
        tipo = 'fijo'
        AND (
          valor_configurado IS NULL
          OR monto = ROUND(valor_configurado)
        )
      )
    );
