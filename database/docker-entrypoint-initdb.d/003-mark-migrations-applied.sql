INSERT INTO app_schema_migrations (version)
VALUES
  ('20261208_remove_savings_goals_and_trips'),
  ('20261209_remove_predefined_expense_categories'),
  ('20261210_add_appointment_series'),
  ('20261211_normalize_persisted_state'),
  ('20261212_align_state_schema_version'),
  ('20261213_enforce_domain_constraints'),
  ('20261214_normalize_relational_links'),
  ('20261215_enforce_single_auth_session'),
  ('20261216_bind_auth_session_to_tab'),
  ('20261217_add_period_cadence'),
  ('20261218_enforce_tithe_amount_integrity'),
  ('20261219_period_settings_per_frequency'),
  ('20261220_remove_grouped_payments_and_projected_obligations'),
  ('20261221_reintroduce_recurring_expenses'),
  ('20261222_add_financial_period_closures'),
  ('20261223_link_savings_deliveries_to_closed_periods'),
  ('20261224_add_period_option_catalog'),
  ('20261225_link_auth_sessions_to_user'),
  ('20261226_enable_multiuser_google_tenants'),
  ('20261227_add_admin_user_approval'),
  ('20261228_add_admin_access_audit'),
  ('20261229_admin_bootstrap_and_role_management'),
  ('20261230_admin_setup_link_consumer'),
  ('20261231_period_customization_lock'),
  ('20270101_expense_formula_snapshots'),
  ('20270102_allow_anchor_in_exact_periods'),
  ('20270103_prevent_empty_financial_period_closures'),
  ('20270104_prevent_appointments_in_closed_periods'),
  ('20270105_bound_recurring_expenses_to_periods'),
  ('20270106_add_manual_income_sources')
ON CONFLICT (version) DO NOTHING;

INSERT INTO opciones_periodo (codigo, etiqueta, orden)
VALUES
  ('1d', 'Diario', 1),
  ('7d', 'Semanal', 2),
  ('15d', 'Quincenal', 3),
  ('1m', 'Mensual', 4),
  ('3m', 'Trimestral', 5),
  ('6m', 'Semestral', 6),
  ('1y', 'Anual', 7)
ON CONFLICT (codigo) DO UPDATE
SET etiqueta = EXCLUDED.etiqueta,
    orden = EXCLUDED.orden;
