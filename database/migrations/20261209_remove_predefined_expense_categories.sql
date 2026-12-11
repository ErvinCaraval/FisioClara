UPDATE categorias_gastos
SET es_personalizada = TRUE
WHERE id ~ '^cat_[a-z_]+$'
  AND es_personalizada = FALSE;
