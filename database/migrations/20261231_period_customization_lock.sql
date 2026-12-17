ALTER TABLE application_settings
  ADD COLUMN IF NOT EXISTS period_customization_lock TEXT;
