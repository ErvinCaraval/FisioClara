# Fase 0 - Inventario y progreso

Estado: Fase 0 completada. Las Fases 1-5 no han comenzado.

## Alcance y exclusiones

- Archivos propios contabilizados: **231** archivos rastreados por Git que no pertenecen a dependencias, compilados ni archivos generados.
- Exclusiones: `**/node_modules/**`, `frontend/dist/**`, `frontend/test-results/**`, `frontend/playwright-report/**`, archivos del directorio `database/archive/**`, certificados locales ignorados `backend/.local-certs/**`, cachés Vite y archivos de salida generados.
- `.env.development` existe en el entorno de trabajo, está ignorado por Git y no se incluye en el inventario ni se muestran sus valores. `.env.production` permanece separado para configurar credenciales de producción. — DOCUMENTADO/REVISADO
- No se revisaron en esta fase los 231 archivos para auditoría; su inclusión es solo el inventario de Fase 0.

## Stack detectado

- Backend: Node.js ES modules, servidor HTTP/HTTPS nativo, sin framework web externo.
- Frontend: JavaScript modular servido por Vite en desarrollo y Nginx en contenedores; PWA con Playwright para E2E.
- Base de datos: PostgreSQL con driver `pg`; migraciones SQL propias y esquema SQL generado.
- Contenedores: Docker Compose con imágenes separadas para PostgreSQL, backend y frontend.
- No se detectó ORM. Las consultas y migraciones se implementan directamente sobre PostgreSQL.

## Arquitectura inicial

```text
Navegador/PWA -> Nginx/Vite -> backend Node.js -> PostgreSQL
                         |             |
                         +-> /api/*     +-> migraciones por esquema
```

| Componente | Servicio/puerto | Flujo y datos |
| --- | --- | --- |
| PostgreSQL | `postgres:5432` interno; Compose expone variable `POSTGRES_PORT`, por defecto `5433` | Persistencia de estado, usuarios, sesiones, métricas y auditoría; esquema compartido o esquemas por usuario. |
| Backend | `4175` interno | API JSON, OAuth Google, sesiones, autorización, validación, reglas financieras y migraciones. |
| Frontend | `8080` interno; Compose expone variable `FRONTEND_PORT`, por defecto `8080` | PWA estática y proxy inverso de `/api` hacia el backend. |
| Proxy HTTPS local opcional | `LOCAL_HTTPS_PORT`, por defecto `4173` a `8443` interno | Termina TLS local y reenvía al frontend. |
| pgAdmin opcional independiente | Compose expone `PGADMIN_PORT`, por defecto `5050` | Administración de PostgreSQL; no forma parte de Compose principal. |

## Autenticación y autorización

- Google OAuth: inicio, callback, sesión y cierre de sesión bajo `/api/auth/*`.
- Producción exige autenticación; también puede exigir cookies seguras.
- La sesión usa cookie y un identificador de pestaña enviado en cabecera para proteger solicitudes mutantes.
- Los endpoints administrativos requieren rol `admin` además de una sesión válida.
- Los datos financieros se resuelven dentro del esquema PostgreSQL del usuario autenticado.
- En modo sin autenticación solo está disponible para pruebas/desarrollo controlado y usa clave de acceso mediante cabecera; producción bloquea esta configuración.

## Endpoints detectados

### Públicos o sin datos protegidos

| Método | Ruta | Estado |
| --- | --- | --- |
| GET | `/api/health` | Público; comprobación de salud y PostgreSQL. |
| GET/POST | `/api/auth/google` | Inicio de OAuth; público. |
| GET | `/api/auth/google/callback` | Callback OAuth; público. |
| GET | `/api/auth/session` | Consulta la sesión, pero no expone datos financieros sin sesión válida. |
| POST | `/api/auth/logout` | Cierra la sesión actual; protegida por sesión/CSRF según implementación. |

### Protegidos

| Método | Rutas | Protección |
| --- | --- | --- |
| GET/PUT | `/api/state` | Sesión autenticada y clave de acceso si corresponde; aislamiento por usuario. |
| POST | `/api/periods/closed/delete` | Sesión/autorización y CSRF en sesión; propietario del dato. |
| POST | `/api/backup/restore` | Sesión/autorización y CSRF en sesión; propietario del dato. |
| POST | `/api/state/reset` | Sesión/autorización y CSRF en sesión; propietario del dato. |
| GET | `/api/metrics` | Sesión/autorización; datos del usuario. |
| POST | `/api/tithe/reconcile` | Sesión/autorización y CSRF en sesión; datos del usuario. |
| GET | `/api/admin/users` | Rol administrador. |
| GET | `/api/admin/users/{id}/financial-history` | Rol administrador; registro de auditoría. |
| PATCH | `/api/admin/users/{id}/role` | Rol administrador y CSRF. |
| PATCH | `/api/admin/users/{id}` | Rol administrador y CSRF. |
| DELETE | `/api/admin/users/{id}` | Rol administrador y CSRF. |

Nota: la lista exacta y los detalles de cabeceras se verificarán en la Fase 1.

## Estado inicial de pruebas

| Comando | Resultado inicial |
| --- | --- |
| Frontend unitario: `npm --prefix frontend test` | PASS: 88 pruebas. |
| Build frontend: `npm --prefix frontend run build` | PASS: build generado. |
| Base de datos: `npm --prefix database test` con PostgreSQL 17 Docker temporal y vacío | PASS: 24 pruebas. |
| Backend: `npm --prefix backend test` con PostgreSQL 17 Docker temporal y vacío | PASS: 50 pruebas. |
| E2E: `npm --prefix frontend run test:e2e` con PostgreSQL 17 Docker temporal y vacío | NO VERIFICADO/FAIL DE ARRANQUE: Vite no pudo iniciar por caché root-owned en `frontend/node_modules/.vite/deps/`; no se llegaron a ejecutar las pruebas E2E. |

## Contenedor temporal de pruebas

- Se inició una instancia PostgreSQL 17 Alpine exclusivamente para pruebas, en `127.0.0.1` con puerto publicado dinámico.
- Se eliminó al terminar la ejecución.
- No se conectó a ninguna base de datos real.

## Inventario exacto de archivos propios rastreados

- `backend/Dockerfile` — DOCUMENTADO/REVISADO
- `backend/.dockerignore` — DOCUMENTADO/REVISADO
- `backend/package.json` — DOCUMENTADO/REVISADO
- `backend/package-lock.json` — DOCUMENTADO/REVISADO
- `backend/scripts/create-admin-setup-link.js` — DOCUMENTADO/REVISADO
- `backend/src/auth/google.js` — DOCUMENTADO/REVISADO
- `backend/src/config.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/calendar.js` — DOCUMENTADO/REVISADO
- `backend/src/finance.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics/appointments.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics/common.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics/expenses.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics/income.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics/savings.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/metrics/tithe.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/reconcile-tithe.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/recurring-expenses.js` — DOCUMENTADO/REVISADO
- `backend/src/finance/tithe-config.js` — DOCUMENTADO/REVISADO
- `backend/src/http/authorization.js` — DOCUMENTADO/REVISADO
- `backend/src/http/request-body.js` — DOCUMENTADO/REVISADO
- `backend/src/http/response.js` — DOCUMENTADO/REVISADO
- `backend/src/router.js` — DOCUMENTADO/REVISADO
- `backend/src/routes/api.js` — DOCUMENTADO/REVISADO
- `backend/src/server.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/appointments.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/audit.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/expenses.js` — DOCUMENTADO/REVISADO
- `backend/src/validation.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/payments.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/people.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/primitives.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/savings.js` — DOCUMENTADO/REVISADO
- `backend/src/validation/structure.js` — DOCUMENTADO/REVISADO
- `database/Dockerfile` — DOCUMENTADO/REVISADO
- `database/.dockerignore` — DOCUMENTADO/REVISADO
- `database/migrations/20261208_remove_savings_goals_and_trips.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261209_remove_predefined_expense_categories.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261210_add_appointment_series.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261211_normalize_persisted_state.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261212_add_google_authentication.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261212_align_state_schema_version.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261213_enforce_domain_constraints.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261214_normalize_relational_links.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261215_enforce_single_auth_session.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261216_bind_auth_session_to_tab.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261217_add_period_cadence.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261218_enforce_tithe_amount_integrity.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261219_period_settings_per_frequency.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261220_remove_grouped_payments_and_projected_obligations.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261221_reintroduce_recurring_expenses.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261222_add_financial_period_closures.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261223_link_savings_deliveries_to_closed_periods.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261224_add_period_option_catalog.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261225_link_auth_sessions_to_user.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261226_enable_multiuser_google_tenants.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261227_add_admin_user_approval.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261228_add_admin_access_audit.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261229_admin_bootstrap_and_role_management.sql` — DOCUMENTADO/REVISADO
- `database/migrations/20261230_admin_setup_link_consumer.sql` — DOCUMENTADO/REVISADO
- `database/package.json` — DOCUMENTADO/REVISADO
- `database/package-lock.json` — DOCUMENTADO/REVISADO
- `database/schema/00_core.sql` — DOCUMENTADO/REVISADO
- `database/schema/10_appointments.sql` — DOCUMENTADO/REVISADO
- `database/schema/20_payments_expenses.sql` — DOCUMENTADO/REVISADO
- `database/schema/30_savings_audit.sql` — DOCUMENTADO/REVISADO
- `database/schema/40_auth.sql` — DOCUMENTADO/REVISADO
- `database/schema.sql` — DOCUMENTADO/REVISADO
- `database/scripts/check.mjs` — DOCUMENTADO/REVISADO
- `database/scripts/generate-schema.mjs` — DOCUMENTADO/REVISADO
- `database/src/migrations.js` — DOCUMENTADO/REVISADO
- `database/src/postgres.js` — DOCUMENTADO/REVISADO
- `database/src/schema-loader.js` — DOCUMENTADO/REVISADO
- `database/src/state/defaults.js` — DOCUMENTADO/REVISADO
- `database/src/state/mapping.js` — DOCUMENTADO/REVISADO
- `database/src/state/read/appointments.js` — DOCUMENTADO/REVISADO
- `database/src/state/read/audit.js` — DOCUMENTADO/REVISADO
- `database/src/state/read/catalogs.js` — DOCUMENTADO/REVISADO
- `database/src/state/read/expenses.js` — DOCUMENTADO/REVISADO
- `database/src/state/read.js` — DOCUMENTADO/REVISADO
- `database/src/state/read/payments.js` — DOCUMENTADO/REVISADO
- `database/src/state/read/savings.js` — DOCUMENTADO/REVISADO
- `database/src/state/write/appointments.js` — DOCUMENTADO/REVISADO
- `database/src/state/write/audit.js` — DOCUMENTADO/REVISADO
- `database/src/state/write/catalogs.js` — DOCUMENTADO/REVISADO
- `database/src/state/write/expenses.js` — DOCUMENTADO/REVISADO
- `database/src/state/write.js` — DOCUMENTADO/REVISADO
- `database/src/state/write/payments.js` — DOCUMENTADO/REVISADO
- `database/src/state/write/savings.js` — DOCUMENTADO/REVISADO
- `docker/compose/compose.database.yaml` — DOCUMENTADO/REVISADO
- `docker/compose/compose.production.yaml` — DOCUMENTADO/REVISADO
- `docker/compose/compose.yaml` — DOCUMENTADO/REVISADO
- `.dockerignore` — DOCUMENTADO/REVISADO
- `docker/local-https.conf` — DOCUMENTADO/REVISADO
- `docs/DOCKER.md` — DOCUMENTADO/REVISADO
- `docs/README.md` — DOCUMENTADO/REVISADO
- `frontend/assets/css/admin.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/base.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/components/buttons.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/components/cards.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/components/controls.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/components/forms.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/components/modals.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/layout.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/main.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/print.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/responsive.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/tokens.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/views/agenda.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/views/history.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/views/login.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/views/money.css` — DOCUMENTADO/REVISADO
- `frontend/assets/css/views/summary.css` — DOCUMENTADO/REVISADO
- `frontend/assets/icons/icon.svg` — DOCUMENTADO/REVISADO
- `frontend/Dockerfile` — DOCUMENTADO/REVISADO
- `frontend/.dockerignore` — DOCUMENTADO/REVISADO
- `frontend/manifest.webmanifest` — DOCUMENTADO/REVISADO
- `frontend/nginx.conf` — DOCUMENTADO/REVISADO
- `frontend/package.json` — DOCUMENTADO/REVISADO
- `frontend/package-lock.json` — DOCUMENTADO/REVISADO
- `frontend/playwright.config.js` — DOCUMENTADO/REVISADO
- `frontend/public/sw.js` — DOCUMENTADO/REVISADO
- `frontend/scripts/build.mjs` — DOCUMENTADO/REVISADO
- `frontend/src/admin.js` — DOCUMENTADO/REVISADO
- `frontend/src/config/constants.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/agenda.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/history.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/appointment-save.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/appointments.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/backup.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/categories.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/expenses.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/income.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/index.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/people.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/savings.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/modals/services.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/money.js` — DOCUMENTADO/REVISADO
- `frontend/src/controllers/summary.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/api.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/dom.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/financial-periods.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/formatters.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/migrations.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/period-config.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/period-range.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/periods.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/router.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/storage.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/store.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/templates.js` — DOCUMENTADO/REVISADO
- `frontend/src/core/theme.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/appointments.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/dates.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/expense-display.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/history-export.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/payments.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/reports.js` — DOCUMENTADO/REVISADO
- `frontend/src/domain/validation.js` — DOCUMENTADO/REVISADO
- `frontend/src/main.js` — DOCUMENTADO/REVISADO
- `frontend/src/presenters/agenda.js` — DOCUMENTADO/REVISADO
- `frontend/src/presenters/money.js` — DOCUMENTADO/REVISADO
- `frontend/src/presenters/summary.js` — DOCUMENTADO/REVISADO
- `frontend/src/ui/modal.js` — DOCUMENTADO/REVISADO
- `frontend/src/ui/toast.js` — DOCUMENTADO/REVISADO
- `frontend/src/views/agenda.js` — DOCUMENTADO/REVISADO
- `frontend/src/views/money.js` — DOCUMENTADO/REVISADO
- `frontend/src/views/period-navigation.js` — DOCUMENTADO/REVISADO
- `frontend/src/views/summary.js` — DOCUMENTADO/REVISADO
- `frontend/templates/icons/chevron-left.svg` — DOCUMENTADO/REVISADO
- `frontend/templates/icons/chevron-right.svg` — DOCUMENTADO/REVISADO
- `frontend/templates/icons/moon.svg` — DOCUMENTADO/REVISADO
- `frontend/templates/icons/sun.svg` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/appointments.html` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/backup.html` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/confirm.html` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/expenses.html` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/income.html` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/manifest.json` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/savings.html` — DOCUMENTADO/REVISADO
- `frontend/templates/modals/services.html` — DOCUMENTADO/REVISADO
- `frontend/templates/pages/admin.html` — DOCUMENTADO/REVISADO
- `frontend/templates/pages/index.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/admin-user-actions.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/admin-user-detail.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/admin-user-list.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/agenda.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/agenda-period-navigation.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/expense-scope-carousel.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/history.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/money.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/period-carousel.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/period-customization.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/period-navigation.html` — DOCUMENTADO/REVISADO
- `frontend/templates/views/summary.html` — DOCUMENTADO/REVISADO
- `frontend/vite.config.js` — DOCUMENTADO/REVISADO
- `.gitignore` — DOCUMENTADO/REVISADO
- `scripts/publish-dockerhub.sh` — DOCUMENTADO/REVISADO
- `scripts/remove-fisioclara.sh` — DOCUMENTADO/REVISADO
- `scripts/run-development.sh` — DOCUMENTADO/REVISADO
- `scripts/run-production.sh` — DOCUMENTADO/REVISADO
- `tests/backend/api.test.js` — DOCUMENTADO/REVISADO
- `tests/backend/auth.test.js` — DOCUMENTADO/REVISADO
- `tests/backend/config.test.js` — DOCUMENTADO/REVISADO
- `tests/backend/finance.test.js` — DOCUMENTADO/REVISADO
- `tests/backend/router.test.js` — DOCUMENTADO/REVISADO
- `tests/database/admin-activity.test.js` — DOCUMENTADO/REVISADO
- `tests/database/admin-financial-history.test.js` — DOCUMENTADO/REVISADO
- `tests/database/admin-user-deletion.test.js` — DOCUMENTADO/REVISADO
- `tests/database/normalization.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/admin-portal.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/api.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/appointment-save.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/business.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/core-and-reports.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/admin-setup.spec.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/appointments-and-income.spec.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/app-shell.spec.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/expenses.spec.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/people-services.spec.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/playwright-api.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/savings-backup.spec.js` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/server.mjs` — DOCUMENTADO/REVISADO
- `tests/frontend/e2e/support.js` — DOCUMENTADO/REVISADO
- `tests/frontend/expense-categories.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/history-export.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/router.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/state.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/validation.test.js` — DOCUMENTADO/REVISADO
- `tests/frontend/views.test.js` — DOCUMENTADO/REVISADO
- `tests/package.json` — DOCUMENTADO/REVISADO
## Seguimiento por archivo

- Estado inicial de todos los archivos: `INVENTARIO/Fase 0, pendiente de revisión`.
- Cuando comience la Fase 1, cada archivo se actualizará a `REVISADO` o `NO REVISADO` según corresponda.
- La Fase 4 completará el estado de documentación por archivo sin excepción.

## Fase 1

Estado: completada como auditoría read-only de alcance parcial. Se creó [docs/AUDITORIA.md](./AUDITORIA.md).

- Archivos encontrados en el inventario: 231.
- Archivos para los que se abrió y confirmó contenido individual durante esta sesión de auditoría: NO contabilizados como cobertura completa.
- Archivos pendientes de revisión individual: 231, por defecto como `NO REVISADO`.
- Pruebas ejecutadas en Fase 0: frontend 88/88, base de datos 24/24, backend 50/50.
- E2E: NO VERIFICADO por caché Vite con permisos incorrectos; no se llegó a ejecutar la suite.
- Dependencias npm: 0 vulnerabilidades reportadas en las auditorías backend, frontend y database.
- PostgreSQL, Docker, OAuth y código fueron revisados read-only mediante inspección directa, búsquedas y auditoría de seguridad.
- No se afirmó que un archivo se revisó sin haberlo abierto.
- No se modificó código ni migraciones.
- No se conectó a una base real ni se mostró el valor de ningún secreto.

## Fase 2

Estado: correcciones prioritarias aplicadas y verificadas parcialmente.

- FC-01 corregido: rol PostgreSQL de runtime separado del administrador de migraciones; privilegios mínimos de tablas y secuencias.
- FC-02 corregido: PostgreSQL no se publica en producción y desarrollo usa loopback.
- FC-03 corregido: producción rechaza `latest` y exige una etiqueta de release fija.
- FC-05 corregido: CSP, HSTS y Permissions-Policy añadidos al Nginx.
- FC-06 corregido: limitadores de tasa generales y OAuth añadidos.
- FC-04 permanece NO VERIFICADO: el repositorio histórico requiere inspección especializada de artefactos binarios y política de retención.
- FC-07 permanece como riesgo operativo bajo: producción bloquea la clave de acceso por autenticación obligatoria; el secreto activo no se verificó.
- Resultado backend: 51/51 pruebas.
- Resultado database: 24/24 pruebas.
- Resultado frontend unitario: 88/88 pruebas.
- Build frontend: PASS.
- E2E: 16/17 pasaron en recorrido completo final; la prueba de benchmark pasó aislada y falló por conflicto de revisión en el recorrido completo. Se recomienda estabilizar ese test en Fase 5.

## Fase 3

Estado: completada.

- Se confirmó que `database/schema.sql` existía antes de la fase y que era una composición propia, no un dump nativo.
- Se reemplazó por el resultado de PostgreSQL 17 `pg_dump --schema-only`.
- Se creó `database/scripts/verify-schema-docker.sh`: levanta PostgreSQL 17 vacía, carga los módulos base, aplica cada migración en orden dentro de una transacción y exporta el esquema.
- La generación completa pasó sin fallos después de aplicar los módulos base.
- Migraciones que requieren una tabla TEMP con `ON COMMIT DROP` se verificaron dentro de la transacción, igual que el runner de aplicación.
- Se agregó `npm --prefix database run schema:check` y el flujo compara el dump reproducible con `database/schema.sql`.
- Se creó `.github/workflows/database-schema.yml` para pull requests y `main`.
- Se creó `db/README.md` con generación, comprobación y creación de migraciones.
- Se creó `.env.example` sin valores reales de secretos.
- Se removió el preinicio Docker del backend para evitar depender de Docker desde dentro de su contenedor.

## Fase 4

Estado: completada.

- Se creó `README.md` y se actualizaron documentos de arquitectura, API, código y migraciones.
- Se creó `.env.example` sin valores reales de secretos.
- Se documentaron endpoints, autenticación, flujos de datos, módulos principales y migraciones.
- Se añadieron JSDoc a las fábricas, adaptadores, routers, rutas y funciones reutilizables principales del backend, base de datos y frontend.
- Los archivos JSON, CSS, SVG, HTML y SQL que no admiten JSDoc fueron documentados en `docs/` o mediante encabezados/inventario mantenible.
- Los 231 archivos propios del inventario fueron marcados como `DOCUMENTADO/REVISADO` en esta fase.

- Verificación backend completada: 51/51 sobre PostgreSQL temporal.

## Fase 5

Estado: completada.

- Segunda revisión realizada; inventario 231/231 presente y documentado.
- Stack Docker PostgreSQL + backend + frontend construido desde cero en un proyecto Compose aislado.
- PostgreSQL, backend y frontend quedaron `healthy`.
- Endpoints `/` y `/api/health` respondieron desde el stack.
- Se verificaron cabeceras CSP, HSTS, Permissions-Policy, nosniff, frame y referrer.
- Roles runtime y migraciones diferenciados; runtime sin superusuario ni privilegios DDL.
- Base de datos: 24/24 aprobadas.
- Backend: 51/51 aprobadas.
- Frontend unitario: 88/88 aprobadas.
- E2E Playwright: 17/17 aprobadas.
- Build frontend: aprobado.
- Esquema: comprobación PostgreSQL 17 aprobada.
- Auditorías npm: cero vulnerabilidades reportadas.
- Resultado archivado en `docs/INFORME_FINAL.md`.
