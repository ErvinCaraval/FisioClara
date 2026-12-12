DELETE FROM sesiones_autenticacion
WHERE expira_en <= NOW();

WITH sesiones_ordenadas AS (
  SELECT
    token_hash,
    ROW_NUMBER() OVER (
      PARTITION BY lower(correo)
      ORDER BY creado_en DESC, expira_en DESC, token_hash DESC
    ) AS posicion
  FROM sesiones_autenticacion
)
DELETE FROM sesiones_autenticacion AS sesion
USING sesiones_ordenadas
WHERE sesion.token_hash = sesiones_ordenadas.token_hash
  AND sesiones_ordenadas.posicion > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_sesiones_autenticacion_correo
  ON sesiones_autenticacion (lower(correo));
