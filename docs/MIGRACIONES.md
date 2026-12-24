# Migraciones de PostgreSQL

Las migraciones se encuentran en `database/migrations/` y son inmutables una vez aplicadas.

| Archivo | Propósito |
|---|---|
| `20261208_remove_savings_goals_and_trips.sql` | Elimina metas de ahorro y viajes obsoletos. |
| `20261209_remove_predefined_expense_categories.sql` | Retira categorías precargadas de gastos. |
| `20261210_add_appointment_series.sql` | Añade series recurrentes de citas. |
| `20261211_normalize_persisted_state.sql` | Normaliza el estado persistido. |
| `20261212_add_google_authentication.sql` | Añade autenticación Google. |
| `20261212_align_state_schema_version.sql` | Sincroniza la versión del estado. |
| `20261213_enforce_domain_constraints.sql` | Añade restricciones de dominio. |
| `20261214_normalize_relational_links.sql` | Normaliza relaciones persistidas. |
| `20261215_enforce_single_auth_session.sql` | Limita cada identidad a una sesión activa. |
| `20261216_bind_auth_session_to_tab.sql` | Vincula sesiones a pestañas. |
| `20261217_add_period_cadence.sql` | Añade cadencias de período. |
| `20261218_enforce_tithe_amount_integrity.sql` | Protege importes de diezmo. |
| `20261219_period_settings_per_frequency.sql` | Separa ajustes por frecuencia. |
| `20261220_remove_grouped_payments_and_projected_obligations.sql` | Divide pagos agrupados y elimina obligaciones proyectadas. |
| `20261221_reintroduce_recurring_expenses.sql` | Reintroduce gastos recurrentes. |
| `20261222_add_financial_period_closures.sql` | Añade cierres financieros. |
| `20261223_link_savings_deliveries_to_closed_periods.sql` | Vincula entregas a períodos cerrados. |
| `20261224_add_period_option_catalog.sql` | Añade catálogo de opciones de período. |
| `20261225_link_auth_sessions_to_user.sql` | Vincula sesiones al usuario. |
| `20261226_enable_multiuser_google_tenants.sql` | Añade tenants independientes por usuario Google. |
| `20261227_add_admin_user_approval.sql` | Añade aprobación y bloqueo de usuarios. |
| `20261228_add_admin_access_audit.sql` | Añade auditoría de acceso administrativo. |
| `20261229_admin_bootstrap_and_role_management.sql` | Añade bootstrap y roles de administrador. |
| `20261230_admin_setup_link_consumer.sql` | Vincula enlaces de configuración inicial al usuario consumidor. |
| `20261231_period_customization_lock.sql` | Añade bloqueo de personalización del período en configuración. |
| `20270101_expense_formula_snapshots.sql` | Añade instantáneas estructuradas `calculo_formula` y su restricción CHECK en `otros_gastos`. |
| `20270102_allow_anchor_in_exact_periods.sql` | Permite anclas válidas en rangos exactos personalizados. |
| `20270103_prevent_empty_financial_period_closures.sql` | Impide cerrar períodos sin cobros, gastos ni aportes registrados. |
| `20270104_prevent_appointments_in_closed_periods.sql` | Impide programar citas dentro de períodos cerrados. |
| `20270116_preserve_appointments_with_closed_periods.sql` | Conserva las citas ya existentes al cerrar períodos y deja que se actualicen sin cambiar su fecha; las nuevas citas o cambios de fecha dentro de cierres siguen bloqueados. |
| `20270115_prevent_early_financial_period_closures.sql` | Impide cerrar un período financiero antes de su fecha final en la zona horaria de Bogotá. |
| `20270105_bound_recurring_expenses_to_periods.sql` | Vincula las programaciones recurrentes nuevas a un período financiero. |
| `20270106_add_manual_income_sources.sql` | Añade fuentes dinámicas y metadatos de ingresos manuales. |
| `20270107_normalize_period_configurations.sql` | Elimina la duplicación de la configuración activa de período y la conserva por opción. |
| `20270108_normalize_recurring_expense_occurrences.sql` | Centraliza en ocurrencias la relación entre gastos y programaciones recurrentes. |
| `20270109_normalize_payment_relations.sql` | Deriva las devoluciones del importe y elimina datos duplicados de asignaciones de cobro. |
| `20270110_normalize_expense_formula_storage.sql` | Normaliza las fórmulas de gastos y sus variables en tablas relacionadas. |
