ALTER TABLE otros_gastos
  ADD COLUMN IF NOT EXISTS calculo_formula JSONB;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'ck_otros_gastos_calculo_formula'
      AND conrelid = 'otros_gastos'::regclass
  ) THEN
    ALTER TABLE otros_gastos
      ADD CONSTRAINT ck_otros_gastos_calculo_formula CHECK (
        calculo_formula IS NULL OR (
          jsonb_typeof(calculo_formula) = 'object' AND
          calculo_formula->>'version' = '1' AND
          jsonb_typeof(calculo_formula->'expression') = 'string' AND
          jsonb_typeof(calculo_formula->'variables') = 'object'
        )
      );
  END IF;
END;
$$;
