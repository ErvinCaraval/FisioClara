ALTER TABLE app_state_meta
  ALTER COLUMN state_schema_version SET DEFAULT 7;

UPDATE app_state_meta
SET state_schema_version = 7
WHERE state_schema_version < 7;
