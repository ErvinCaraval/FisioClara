DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM otros_gastos AS expense
    CROSS JOIN LATERAL jsonb_each(expense.calculo_formula->'variables') AS variable
    WHERE expense.calculo_formula IS NOT NULL
      AND jsonb_typeof(variable.value) IS DISTINCT FROM 'number'
  ) THEN
    RAISE EXCEPTION
      'Una fórmula guardada contiene variables que no son numéricas; requiere reconciliación explícita.';
  END IF;
END;
$$;

CREATE TABLE formulas_gasto (
  gasto_id TEXT PRIMARY KEY REFERENCES otros_gastos(id) ON DELETE CASCADE,
  version SMALLINT NOT NULL CHECK (version = 1),
  expresion TEXT NOT NULL CHECK (length(btrim(expresion)) > 0)
);

CREATE TABLE variables_formula_gasto (
  gasto_id TEXT NOT NULL REFERENCES formulas_gasto(gasto_id) ON DELETE CASCADE,
  nombre TEXT NOT NULL CHECK (nombre ~ '^[A-Za-z_][A-Za-z0-9_]*$'),
  valor NUMERIC NOT NULL CHECK (valor >= 0),
  PRIMARY KEY (gasto_id, nombre)
);

INSERT INTO formulas_gasto (gasto_id, version, expresion)
SELECT id, (calculo_formula->>'version')::SMALLINT, calculo_formula->>'expression'
FROM otros_gastos
WHERE calculo_formula IS NOT NULL;

INSERT INTO variables_formula_gasto (gasto_id, nombre, valor)
SELECT expense.id, variable.key, variable.value::TEXT::NUMERIC
FROM otros_gastos AS expense
CROSS JOIN LATERAL jsonb_each(expense.calculo_formula->'variables') AS variable
WHERE expense.calculo_formula IS NOT NULL;

ALTER TABLE otros_gastos
  DROP CONSTRAINT IF EXISTS ck_otros_gastos_calculo_formula,
  DROP COLUMN calculo_formula;
