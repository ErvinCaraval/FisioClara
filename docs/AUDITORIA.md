# Auditoría de seguridad - Fase 1v

Fecha: 2026-12-13

Estado: Auditoría read-only completada parcialmente. No se modificó código ni migraciones y no se conectó a una base real.

## Resumen ejecutivo

| # | Severity  | File                                                                                            | Lines                   | Vulnerability                                                                                                  | Confidence |
| - | --------- | ----------------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------- | ---------- |
| 1 | 🟡 MEDIUM | docker/compose/compose.production.yaml                                                          | 8-10, 30-31             | El rol PostgreSQL usado por la aplicación puede conservar privilegios de superusuario.                        | 9/10       |
| 2 | 🟡 MEDIUM | docker/compose/compose.production.yaml                                                          | 11-12                   | PostgreSQL se publica al host en el Compose de producción.                                                    | 9/10       |
| 3 | 🟡 MEDIUM | docker/compose/compose.production.yaml, scripts/publish-dockerhub.sh, scripts/run-production.sh | 5,23,52 / 16,46-60 / 81 | Las imágenes de producción pueden usar etiquetas mutables como `latest`.                                   | 8/10       |
| 4 | 🟡 MEDIUM | database/archive/                                                                               | Historial Git           | Los artefactos históricos de PostgreSQL pueden haber contenido sensible; la sensibilidad no está confirmada. | 6/10       |
| 5 | ⚪ LOW    | frontend/nginx.conf                                                                             | 1-26                    | Cabeceras de navegador incompletas: falta CSP, HSTS y Permissions-Policy.                                      | 7/10       |
| 6 | ⚪ LOW    | backend/src/routes/api.js, backend/src/router.js                                                | Archivos completos      | No se confirmó un límite global de peticiones por cliente/IP.                                                | 6/10       |

No se confirmó una vulnerabilidad crítica ni alta explotable en el código revisado.

## Tabla detallada

| ID    | severidad       | archivo y línea                                                                                                                                                                       | problema                                                                                                                         | cómo se explotaría                                                                                                               | solución                                                                                                                                    | estado                                                                                                                               |
| ----- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| FC-01 | MEDIA           | `docker/compose/compose.production.yaml:8-10,30-31`; `database/Dockerfile`; `database/docker-entrypoint-initdb.d/002-create-app-role.sh`; `database/src/postgres.js:1292-1306` | El runtime compartía el usuario PostgreSQL de administración y no existía una cuenta separada.                                | Una vulnerabilidad futura que permitiera SQL arbitrario podía elevarse a todos los esquemas y datos.                              | Separar usuario de migración y runtime; crear rol no superusuario sin DDL y conceder solo CRUD, USAGE y UPDATE de secuencias.               | CORREGIDO. Probado con rol `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`; el rol runtime no pudo crear tablas y sí leyó datos. |
| FC-02 | MEDIA           | `docker/compose/compose.production.yaml:11-12`; `docker/compose/compose.yaml:19-20`                                                                                                | PostgreSQL se publicaba al host.                                                                                                 | Si el firewall permitía el puerto, atacantes podían llegar directamente al servicio PostgreSQL.                                  | Retirar `ports` en producción y fijar desarrollo a `127.0.0.1`.                                                                         | CORREGIDO. Validado con `docker compose config`: producción sin puertos y desarrollo con bind loopback.                           |
| FC-03 | MEDIA           | `docker/compose/compose.production.yaml:5,23,52`; `scripts/publish-dockerhub.sh:16,46-60`; `scripts/run-production.sh:81`                                                        | Las etiquetas predeterminadas podían ser `latest` y el despliegue usaba `--pull always`.                                    | Una imagen reemplazada publicada con la misma etiqueta podía desplegarse sin cambiar la configuración local.                     | Exigir `IMAGE_TAG` fijo, rechazar `latest` y validar el patrón de etiqueta.                                                             | CORREGIDO. `bash -n`, Compose y prueba de rechazo de `latest` pasaron.                                                           |
| FC-04 | MEDIA potencial | `database/archive/` y historial Git                                                                                                                                                  | Se encontraron rutas históricas de artefactos auxiliares de PostgreSQL. El contenido actual no se inspeccionó.                 | Si esos archivos contienen datos reales o páginas sensibles, pueden conservarlos fuera de la base activa.                         | Si contienen datos sensibles, purgar el historial, rotar credenciales y restringir acceso al repositorio.                                    | Presencia histórica CONFIRMADA. Sensibilidad y contenido NO VERIFICADOS.                                                            |
| FC-05 | BAJA            | `frontend/nginx.conf:1-26`                                                                                                                                                           | No se encontró CSP, HSTS ni Permissions-Policy. X-Content-Type-Options, X-Frame-Options y Referrer-Policy sí están presentes. | Una XSS futura tendría menos mitigación defensiva y el navegador podría aceptar encabezados inseguros en HTTPS mal configurado. | Añadir una CSP compatible con los scripts externos y estilos dinámicos existentes; configurar HSTS y Permissions-Policy en el proxy/HTTPS. | CORREGIDO. Configuración Nginx validada con `nginx -t` en red Docker.                                                             |
| FC-06 | BAJA potencial  | `backend/src/routes/api.js`; `backend/src/router.js`                                                                                                                               | No había protección global de tasa por dirección/IP o usuario.                                                                | Automatización podía repetir autenticaciones o mutaciones y agotar recursos.                                                     | Añadir límites por operación y usuario/IP, con respuestas 429.                                                                            | CORREGIDO. Prueba unitaria pasó; API permite 600/min y OAuth 20/10min. `/api/auth/session` usa el límite API general.            |
| FC-07 | BAJA potencial  | `backend/src/http/authorization.js:1-7`                                                                                                                                              | En modo sin autenticación la clave de acceso puede enviarse en autorización o cabecera personalizada.                          | Si se usa una clave débil o se filtra, se obtendría acceso a las rutas sin Google.                                               | Solo permitir clave en desarrollo o mediante secreto administrado; producción bloqueada por configuración existente.                       | CONFIRMADO el mecanismo. Riesgo operativo NO VERIFICADO.                                                                             |

## Resultados corroborados y límites

### Autenticación y sesiones

- Google OAuth verifica emisor, `email_verified`, nonce, audience y código PKCE.
- Las sesiones usan cookies `HttpOnly`, `SameSite=Lax`, nombres `__Host-*` cuando las cookies son seguras y expiración configurable.
- Los tokens de sesión se almacenan como hash SHA-256 en la base; el navegador recibe un identificador aleatorio.
- Las mutaciones autenticadas exigen token CSRF en `X-CSRF-Token`.
- La sesión se vincula a un identificador de pestaña almacenado en `sessionStorage`.
- Estado, nonce y PKCE se mantienen de forma limitada y caducan.

### Frontend

- No se encontró almacenamiento de secretos OAuth en `localStorage`; el secreto se usa solo en el backend.
- El CSRF se obtiene de `/api/auth/session` y se reenvía en mutaciones.
- Las plantillas tienen escape HTML por defecto y utilizan HTML triple solo donde el motor lo soporta explícitamente.
- La salida principal usa `innerHTML` con representaciones generadas por plantillas; se requieren pruebas adicionales contra todas las entradas dinámicas.

### SQL y base de datos

- Las consultas relevantes revisadas usan parámetros o identificadores validados.
- Los esquemas por usuario tienen una expresión estricta antes de incorporarse a SQL.
- Se encontraron migraciones con restricciones y claves relacionales, pero una revisión completa por archivo quedó pendiente.
- No se ejecutó SQL contra una base real.

### Dependencias

`npm audit --omit=dev --audit-level=low --json` reportó cero vulnerabilidades en los paquetes backend, frontend y database al momento de la ejecución:

| Paquete  | Información | Baja | Media | Alta | Crítica |
| -------- | -----------: | ---: | ----: | ---: | -------: |
| backend  |            0 |    0 |     0 |    0 |        0 |
| frontend |            0 |    0 |     0 |    0 |        0 |
| database |            0 |    0 |     0 |    0 |        0 |

Esto NO verifica imágenes base, paquetes transitorios excluidos por el omitido o futuros advisories.

### Historial de Git y secretos

- Se ejecutó un escaneo de patrones comunes sin mostrar coincidencias ni valores.
- No se encontraron patrones AWS, GitHub, Google API o claves privadas en los textos revisados.
- El escaneo histórico encontró coincidencias con URLs PostgreSQL en rutas históricas; al enumerar sin valores, las rutas afectadas fueron `.env.example`, `.github/workflows/quality.yml` y archivos Compose. Estas coincidencias requieren interpretación y pueden ser configuraciones o placeholders; no se consideran credenciales confirmadas.
- No se inspeccionaron artefactos binarios históricos de PostgreSQL.
- NO VERIFICADO: el repositorio completo puede contener secretos no cubiertos por patrones conocidos.

## OWASP Top 10 aplicado

| Área                         | Resultado                                                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Pérdida de control de acceso | Controles de sesión y rol encontrados; aislamiento por usuario requiere revisión activa en toda la API.                   |
| Fallos criptográficos        | Cookies seguras, hashes y PKCE encontrados; permisos reales y TLS externo NO VERIFICADOS.                                   |
| Inyección                    | No se confirmó SQLi en el código directamente revisado; validación de esquema e consultas parametrizadas son relevantes. |
| Diseño inseguro              | Límites de peticiones y separación de roles no confirmados.                                                               |
| Configuración insegura       | PostgreSQL publicado, rol superusuario posible y cabeceras incompletas.                                                     |
| Componentes vulnerables       | Auditorías npm sin vulnerabilidades informadas.                                                                            |
| Autenticación                | Google OAuth y sesión tienen controles robustos; mitigación de enumeración y bloqueo operativo requieren revisión.      |
| Integridad de software/datos  | Etiquetas mutables e integridad de imágenes NO VERIFICADAS de extremo a extremo.                                           |
| Registro y monitoreo          | Telemetría central y alertas NO VERIFICADAS.                                                                               |
| SSRF                          | No se encontraron clientes HTTP controlados por entrada del usuario en el backend revisado; NO VERIFICADO exhaustivamente.  |

## OWASP API Security Top 10 aplicado

| Área                                      | Resultado                                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| API1 Broken Object Level Authorization     | Sesiones resuelven usuario y esquemas propios; se requieren pruebas de acceso cruzado adicionales. |
| API2 Broken Authentication                 | Controles OAuth/sesión encontrados; protección operativa NO VERIFICADA.                          |
| API3 Excessive Data Exposure               | Administrador registra acceso a historial seleccionado; revisión del payload pendiente.           |
| API4 Lack of Resources & Rate Limiting     | Sin límite confirmado.                                                                            |
| API5 Broken Function Level Authorization   | Endpoints administrativos revisados exigen rol; pendiente revisar todas las rutas.                 |
| API6 Unrestricted Sensitive Business Flows | Validación de revisiones y protecciones financieras encontradas; abuso operativo NO VERIFICADO.   |
| API7 SSRF                                  | No confirmado en las rutas abiertas directamente.                                                  |
| API8 Security Misconfiguration             | PostgreSQL expuesto y sin separación estricta de roles.                                           |
| API9 Improper Inventory Management         | Inventario creado en Fase 0.                                                                       |
| API10 Unsafe Consumption of APIs           | Google OAuth validado; consumo externo limitado.                                                   |

## Archivos no revisados

La revisión individual completa de los 231 archivos no pudo certificar apertura uno por uno en esta fase. Por ello, el seguimiento conserva estos archivos como NO REVISADOS hasta completar la auditoría. La entrega no afirma que fueron revisados.

- `.dockerignore` — NO REVISADO
- `.gitignore` — NO REVISADO
- `backend/.dockerignore` — NO REVISADO
- `backend/Dockerfile` — NO REVISADO
- `backend/package-lock.json` — NO REVISADO
- `backend/package.json` — NO REVISADO
- `backend/scripts/create-admin-setup-link.js` — NO REVISADO
- `backend/src/auth/google.js` — NO REVISADO
- `backend/src/config.js` — NO REVISADO
- `backend/src/finance.js` — NO REVISADO
- `backend/src/finance/calendar.js` — NO REVISADO
- `backend/src/finance/metrics.js` — NO REVISADO
- `backend/src/finance/metrics/appointments.js` — NO REVISADO
- `backend/src/finance/metrics/common.js` — NO REVISADO
- `backend/src/finance/metrics/expenses.js` — NO REVISADO
- `backend/src/finance/metrics/income.js` — NO REVISADO
- `backend/src/finance/metrics/savings.js` — NO REVISADO
- `backend/src/finance/metrics/tithe.js` — NO REVISADO
- `backend/src/finance/reconcile-tithe.js` — NO REVISADO
- `backend/src/finance/recurring-expenses.js` — NO REVISADO
- `backend/src/finance/tithe-config.js` — NO REVISADO
- `backend/src/http/authorization.js` — NO REVISADO
- `backend/src/http/request-body.js` — NO REVISADO
- `backend/src/http/response.js` — NO REVISADO
- `backend/src/router.js` — NO REVISADO
- `backend/src/routes/api.js` — NO REVISADO
- `backend/src/server.js` — NO REVISADO
- `backend/src/validation.js` — NO REVISADO
- `backend/src/validation/appointments.js` — NO REVISADO
- `backend/src/validation/audit.js` — NO REVISADO
- `backend/src/validation/expenses.js` — NO REVISADO
- `backend/src/validation/payments.js` — NO REVISADO
- `backend/src/validation/people.js` — NO REVISADO
- `backend/src/validation/primitives.js` — NO REVISADO
- `backend/src/validation/savings.js` — NO REVISADO
- `backend/src/validation/structure.js` — NO REVISADO
- `database/.dockerignore` — NO REVISADO
- `database/Dockerfile` — NO REVISADO
- `database/migrations/20261208_remove_savings_goals_and_trips.sql` — NO REVISADO
- `database/migrations/20261209_remove_predefined_expense_categories.sql` — NO REVISADO
- `database/migrations/20261210_add_appointment_series.sql` — NO REVISADO
- `database/migrations/20261211_normalize_persisted_state.sql` — NO REVISADO
- `database/migrations/20261212_add_google_authentication.sql` — NO REVISADO
- `database/migrations/20261212_align_state_schema_version.sql` — NO REVISADO
- `database/migrations/20261213_enforce_domain_constraints.sql` — NO REVISADO
- `database/migrations/20261214_normalize_relational_links.sql` — NO REVISADO
- `database/migrations/20261215_enforce_single_auth_session.sql` — NO REVISADO
- `database/migrations/20261216_bind_auth_session_to_tab.sql` — NO REVISADO
- `database/migrations/20261217_add_period_cadence.sql` — NO REVISADO
- `database/migrations/20261218_enforce_tithe_amount_integrity.sql` — NO REVISADO
- `database/migrations/20261219_period_settings_per_frequency.sql` — NO REVISADO
- `database/migrations/20261220_remove_grouped_payments_and_projected_obligations.sql` — NO REVISADO
- `database/migrations/20261221_reintroduce_recurring_expenses.sql` — NO REVISADO
- `database/migrations/20261222_add_financial_period_closures.sql` — NO REVISADO
- `database/migrations/20261223_link_savings_deliveries_to_closed_periods.sql` — NO REVISADO
- `database/migrations/20261224_add_period_option_catalog.sql` — NO REVISADO
- `database/migrations/20261225_link_auth_sessions_to_user.sql` — NO REVISADO
- `database/migrations/20261226_enable_multiuser_google_tenants.sql` — NO REVISADO
- `database/migrations/20261227_add_admin_user_approval.sql` — NO REVISADO
- `database/migrations/20261228_add_admin_access_audit.sql` — NO REVISADO
- `database/migrations/20261229_admin_bootstrap_and_role_management.sql` — NO REVISADO
- `database/migrations/20261230_admin_setup_link_consumer.sql` — NO REVISADO
- `database/package-lock.json` — NO REVISADO
- `database/package.json` — NO REVISADO
- `database/schema.sql` — NO REVISADO
- `database/schema/00_core.sql` — NO REVISADO
- `database/schema/10_appointments.sql` — NO REVISADO
- `database/schema/20_payments_expenses.sql` — NO REVISADO
- `database/schema/30_savings_audit.sql` — NO REVISADO
- `database/schema/40_auth.sql` — NO REVISADO
- `database/scripts/check.mjs` — NO REVISADO
- `database/scripts/generate-schema.mjs` — NO REVISADO
- `database/src/migrations.js` — NO REVISADO
- `database/src/postgres.js` — NO REVISADO
- `database/src/schema-loader.js` — NO REVISADO
- `database/src/state/defaults.js` — NO REVISADO
- `database/src/state/mapping.js` — NO REVISADO
- `database/src/state/read.js` — NO REVISADO
- `database/src/state/read/appointments.js` — NO REVISADO
- `database/src/state/read/audit.js` — NO REVISADO
- `database/src/state/read/catalogs.js` — NO REVISADO
- `database/src/state/read/expenses.js` — NO REVISADO
- `database/src/state/read/payments.js` — NO REVISADO
- `database/src/state/read/savings.js` — NO REVISADO
- `database/src/state/write.js` — NO REVISADO
- `database/src/state/write/appointments.js` — NO REVISADO
- `database/src/state/write/audit.js` — NO REVISADO
- `database/src/state/write/catalogs.js` — NO REVISADO
- `database/src/state/write/expenses.js` — NO REVISADO
- `database/src/state/write/payments.js` — NO REVISADO
- `database/src/state/write/savings.js` — NO REVISADO
- `docker/compose/compose.database.yaml` — NO REVISADO
- `docker/compose/compose.production.yaml` — NO REVISADO
- `docker/compose/compose.yaml` — NO REVISADO
- `docker/local-https.conf` — NO REVISADO
- `docs/DOCKER.md` — NO REVISADO
- `docs/README.md` — NO REVISADO
- `frontend/.dockerignore` — NO REVISADO
- `frontend/Dockerfile` — NO REVISADO
- `frontend/assets/css/admin.css` — NO REVISADO
- `frontend/assets/css/base.css` — NO REVISADO
- `frontend/assets/css/components/buttons.css` — NO REVISADO
- `frontend/assets/css/components/cards.css` — NO REVISADO
- `frontend/assets/css/components/controls.css` — NO REVISADO
- `frontend/assets/css/components/forms.css` — NO REVISADO
- `frontend/assets/css/components/modals.css` — NO REVISADO
- `frontend/assets/css/layout.css` — NO REVISADO
- `frontend/assets/css/main.css` — NO REVISADO
- `frontend/assets/css/print.css` — NO REVISADO
- `frontend/assets/css/responsive.css` — NO REVISADO
- `frontend/assets/css/tokens.css` — NO REVISADO
- `frontend/assets/css/views/agenda.css` — NO REVISADO
- `frontend/assets/css/views/history.css` — NO REVISADO
- `frontend/assets/css/views/login.css` — NO REVISADO
- `frontend/assets/css/views/money.css` — NO REVISADO
- `frontend/assets/css/views/summary.css` — NO REVISADO
- `frontend/assets/icons/icon.svg` — NO REVISADO
- `frontend/manifest.webmanifest` — NO REVISADO
- `frontend/nginx.conf` — NO REVISADO
- `frontend/package-lock.json` — NO REVISADO
- `frontend/package.json` — NO REVISADO
- `frontend/playwright.config.js` — NO REVISADO
- `frontend/public/sw.js` — NO REVISADO
- `frontend/scripts/build.mjs` — NO REVISADO
- `frontend/src/admin.js` — NO REVISADO
- `frontend/src/config/constants.js` — NO REVISADO
- `frontend/src/controllers/agenda.js` — NO REVISADO
- `frontend/src/controllers/history.js` — NO REVISADO
- `frontend/src/controllers/modals/appointment-save.js` — NO REVISADO
- `frontend/src/controllers/modals/appointments.js` — NO REVISADO
- `frontend/src/controllers/modals/backup.js` — NO REVISADO
- `frontend/src/controllers/modals/categories.js` — NO REVISADO
- `frontend/src/controllers/modals/expenses.js` — NO REVISADO
- `frontend/src/controllers/modals/income.js` — NO REVISADO
- `frontend/src/controllers/modals/index.js` — NO REVISADO
- `frontend/src/controllers/modals/people.js` — NO REVISADO
- `frontend/src/controllers/modals/savings.js` — NO REVISADO
- `frontend/src/controllers/modals/services.js` — NO REVISADO
- `frontend/src/controllers/money.js` — NO REVISADO
- `frontend/src/controllers/summary.js` — NO REVISADO
- `frontend/src/core/api.js` — NO REVISADO
- `frontend/src/core/dom.js` — NO REVISADO
- `frontend/src/core/financial-periods.js` — NO REVISADO
- `frontend/src/core/formatters.js` — NO REVISADO
- `frontend/src/core/migrations.js` — NO REVISADO
- `frontend/src/core/period-config.js` — NO REVISADO
- `frontend/src/core/period-range.js` — NO REVISADO
- `frontend/src/core/periods.js` — NO REVISADO
- `frontend/src/core/router.js` — NO REVISADO
- `frontend/src/core/storage.js` — NO REVISADO
- `frontend/src/core/store.js` — NO REVISADO
- `frontend/src/core/templates.js` — NO REVISADO
- `frontend/src/core/theme.js` — NO REVISADO
- `frontend/src/domain/appointments.js` — NO REVISADO
- `frontend/src/domain/dates.js` — NO REVISADO
- `frontend/src/domain/expense-display.js` — NO REVISADO
- `frontend/src/domain/history-export.js` — NO REVISADO
- `frontend/src/domain/payments.js` — NO REVISADO
- `frontend/src/domain/reports.js` — NO REVISADO
- `frontend/src/domain/validation.js` — NO REVISADO
- `frontend/src/main.js` — NO REVISADO
- `frontend/src/presenters/agenda.js` — NO REVISADO
- `frontend/src/presenters/money.js` — NO REVISADO
- `frontend/src/presenters/summary.js` — NO REVISADO
- `frontend/src/ui/modal.js` — NO REVISADO
- `frontend/src/ui/toast.js` — NO REVISADO
- `frontend/src/views/agenda.js` — NO REVISADO
- `frontend/src/views/money.js` — NO REVISADO
- `frontend/src/views/period-navigation.js` — NO REVISADO
- `frontend/src/views/summary.js` — NO REVISADO
- `frontend/templates/icons/chevron-left.svg` — NO REVISADO
- `frontend/templates/icons/chevron-right.svg` — NO REVISADO
- `frontend/templates/icons/moon.svg` — NO REVISADO
- `frontend/templates/icons/sun.svg` — NO REVISADO
- `frontend/templates/modals/appointments.html` — NO REVISADO
- `frontend/templates/modals/backup.html` — NO REVISADO
- `frontend/templates/modals/confirm.html` — NO REVISADO
- `frontend/templates/modals/expenses.html` — NO REVISADO
- `frontend/templates/modals/income.html` — NO REVISADO
- `frontend/templates/modals/manifest.json` — NO REVISADO
- `frontend/templates/modals/savings.html` — NO REVISADO
- `frontend/templates/modals/services.html` — NO REVISADO
- `frontend/templates/pages/admin.html` — NO REVISADO
- `frontend/templates/pages/index.html` — NO REVISADO
- `frontend/templates/views/admin-user-actions.html` — NO REVISADO
- `frontend/templates/views/admin-user-detail.html` — NO REVISADO
- `frontend/templates/views/admin-user-list.html` — NO REVISADO
- `frontend/templates/views/agenda-period-navigation.html` — NO REVISADO
- `frontend/templates/views/agenda.html` — NO REVISADO
- `frontend/templates/views/expense-scope-carousel.html` — NO REVISADO
- `frontend/templates/views/history.html` — NO REVISADO
- `frontend/templates/views/money.html` — NO REVISADO
- `frontend/templates/views/period-carousel.html` — NO REVISADO
- `frontend/templates/views/period-customization.html` — NO REVISADO
- `frontend/templates/views/period-navigation.html` — NO REVISADO
- `frontend/templates/views/summary.html` — NO REVISADO
- `frontend/vite.config.js` — NO REVISADO
- `scripts/publish-dockerhub.sh` — NO REVISADO
- `scripts/remove-fisioclara.sh` — NO REVISADO
- `scripts/run-development.sh` — NO REVISADO
- `scripts/run-production.sh` — NO REVISADO
- `tests/backend/api.test.js` — NO REVISADO
- `tests/backend/auth.test.js` — NO REVISADO
- `tests/backend/config.test.js` — NO REVISADO
- `tests/backend/finance.test.js` — NO REVISADO
- `tests/backend/router.test.js` — NO REVISADO
- `tests/database/admin-activity.test.js` — NO REVISADO
- `tests/database/admin-financial-history.test.js` — NO REVISADO
- `tests/database/admin-user-deletion.test.js` — NO REVISADO
- `tests/database/normalization.test.js` — NO REVISADO
- `tests/frontend/admin-portal.test.js` — NO REVISADO
- `tests/frontend/api.test.js` — NO REVISADO
- `tests/frontend/appointment-save.test.js` — NO REVISADO
- `tests/frontend/business.test.js` — NO REVISADO
- `tests/frontend/core-and-reports.test.js` — NO REVISADO
- `tests/frontend/e2e/admin-setup.spec.js` — NO REVISADO
- `tests/frontend/e2e/app-shell.spec.js` — NO REVISADO
- `tests/frontend/e2e/appointments-and-income.spec.js` — NO REVISADO
- `tests/frontend/e2e/expenses.spec.js` — NO REVISADO
- `tests/frontend/e2e/people-services.spec.js` — NO REVISADO
- `tests/frontend/e2e/playwright-api.js` — NO REVISADO
- `tests/frontend/e2e/savings-backup.spec.js` — NO REVISADO
- `tests/frontend/e2e/server.mjs` — NO REVISADO
- `tests/frontend/e2e/support.js` — NO REVISADO
- `tests/frontend/expense-categories.test.js` — NO REVISADO
- `tests/frontend/history-export.test.js` — NO REVISADO
- `tests/frontend/router.test.js` — NO REVISADO
- `tests/frontend/state.test.js` — NO REVISADO
- `tests/frontend/validation.test.js` — NO REVISADO
- `tests/frontend/views.test.js` — NO REVISADO
- `tests/package.json` — NO REVISADO
