#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DATABASE_DIR="$ROOT/database"
CONTAINER_NAME="fisioclara-schema-verify-$$"
OUTPUT="$DATABASE_DIR/schema.sql"
TEMP_OUTPUT="$(mktemp)"
CHECK_ONLY=false
POSTGRES_IMAGE="${POSTGRES_IMAGE:-postgres:17-alpine}"

if [[ "${1:-}" == "--check" ]]; then
  CHECK_ONLY=true
fi

cleanup() {
  docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true
  rm -f "$TEMP_OUTPUT"
}
trap cleanup EXIT

pull_attempt=1
pull_attempts="${POSTGRES_PULL_ATTEMPTS:-5}"
until docker pull "$POSTGRES_IMAGE"; do
  if (( pull_attempt >= pull_attempts )); then
    echo "Error: no se pudo descargar $POSTGRES_IMAGE después de $pull_attempts intentos." >&2
    echo "Docker Hub respondió con un error de red (por ejemplo 502 Bad Gateway). Reintenta el workflow o verifica el servicio de Docker Hub." >&2
    exit 1
  fi
  echo "No se pudo descargar $POSTGRES_IMAGE (intento $pull_attempt/$pull_attempts). Reintentando en 10 segundos..." >&2
  sleep 10
  ((pull_attempt+=1))
done

docker run -d \
  --name "$CONTAINER_NAME" \
  -e POSTGRES_USER=fisioclara_verify \
  -e POSTGRES_PASSWORD=fisioclara_verify \
  -e POSTGRES_DB=fisioclara_verify \
  "$POSTGRES_IMAGE" >/dev/null

DATABASE_READY=false
for _ in $(seq 1 60); do
  if docker exec "$CONTAINER_NAME" pg_isready \
    --host=127.0.0.1 \
    --username=fisioclara_verify \
    --dbname=fisioclara_verify >/dev/null 2>&1; then
    DATABASE_READY=true
    break
  fi
  sleep 1
done

if [[ "$DATABASE_READY" != true ]]; then
  echo "Error: PostgreSQL no estuvo disponible por TCP después de 60 segundos." >&2
  docker logs "$CONTAINER_NAME" >&2
  exit 1
fi

for module in 00_core.sql 10_appointments.sql 20_payments_expenses.sql 30_savings_audit.sql 40_auth.sql; do
  docker exec -i "$CONTAINER_NAME" psql \
    -v ON_ERROR_STOP=1 \
    -U fisioclara_verify \
    -d fisioclara_verify < "$DATABASE_DIR/schema/$module"
done

docker exec -i "$CONTAINER_NAME" psql \
  -v ON_ERROR_STOP=1 \
  -U fisioclara_verify \
  -d fisioclara_verify <<'SQL'
CREATE TABLE IF NOT EXISTS app_schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
SQL

for migration in "$DATABASE_DIR"/migrations/*.sql; do
  version="$(basename "$migration" .sql)"
  {
    echo "BEGIN;"
    cat "$migration"
    echo "COMMIT;"
  } | docker exec -i "$CONTAINER_NAME" psql \
    -v ON_ERROR_STOP=1 \
    -U fisioclara_verify \
    -d fisioclara_verify
  docker exec -i "$CONTAINER_NAME" psql \
    -v ON_ERROR_STOP=1 \
    -U fisioclara_verify \
    -d fisioclara_verify \
    -c "INSERT INTO app_schema_migrations (version) VALUES ('$version') ON CONFLICT DO NOTHING;"
done

docker exec "$CONTAINER_NAME" pg_dump \
  -U fisioclara_verify \
  -d fisioclara_verify \
  --schema-only \
  --no-owner \
  --no-privileges \
  --no-comments \
  --schema=public | sed \
    -e '/restrict [A-Za-z0-9]/d' \
    -e '/unrestrict [A-Za-z0-9]/d' \
    -e "/SELECT pg_catalog.set_config('search_path', '', false);/d" \
    -e '/^SET transaction_timeout = 0;$/d' \
    -e 's/^CREATE SCHEMA public;$/CREATE SCHEMA IF NOT EXISTS public;/' \
    -e 's/public\.//g' > "$TEMP_OUTPUT"

cat >> "$TEMP_OUTPUT" <<'SQL'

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
  ('20270106_add_manual_income_sources'),
  ('20270107_normalize_period_configurations'),
  ('20270108_normalize_recurring_expense_occurrences'),
  ('20270109_normalize_payment_relations'),
  ('20270110_normalize_expense_formula_storage'),
  ('20270111_require_income_or_expense_for_period_closure'),
  ('20270112_add_onboarding_progress'),
  ('20270113_prevent_overlapping_closed_periods'),
  ('20270114_persist_period_customization_restore'),
  ('20270115_prevent_early_financial_period_closures'),
  ('20270116_preserve_appointments_with_closed_periods'),
  ('20270117_google_calendar_integration'),
  ('20270118_add_super_admin_role')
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
SQL

if [[ "$CHECK_ONLY" == true ]]; then
  if [[ ! -f "$OUTPUT" ]] || ! cmp -s "$TEMP_OUTPUT" "$OUTPUT"; then
    cp "$TEMP_OUTPUT" /tmp/fisioclara-schema-generated.sql
    diff -u "$OUTPUT" "$TEMP_OUTPUT" | head -n 80 || true
    echo "Error: db/schema.sql does not match the PostgreSQL 17 migration result." >&2
    exit 1
  fi
  echo "OK: db/schema.sql matches the PostgreSQL 17 migration result."
else
  mv "$TEMP_OUTPUT" "$OUTPUT"
  chmod 0644 "$OUTPUT"
  echo "Generated $OUTPUT with PostgreSQL 17 pg_dump."
fi
