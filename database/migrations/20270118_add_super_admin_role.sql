ALTER TABLE usuarios
  DROP CONSTRAINT IF EXISTS usuarios_rol_check;

ALTER TABLE usuarios
  ADD CONSTRAINT usuarios_rol_check
  CHECK (rol IN ('usuario', 'admin', 'super_admin'));

UPDATE usuarios
SET rol = 'super_admin', actualizado_en = NOW()
WHERE id = (
  SELECT id
  FROM usuarios
  WHERE rol = 'admin'
    AND estado_acceso = 'activo'
  ORDER BY id
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1
  FROM usuarios
  WHERE rol = 'super_admin'
);

ALTER TABLE onboarding_progress
  DROP CONSTRAINT IF EXISTS onboarding_progress_role_check;

ALTER TABLE onboarding_progress
  ADD CONSTRAINT onboarding_progress_role_check
  CHECK (role IN ('usuario', 'admin', 'super_admin'));
