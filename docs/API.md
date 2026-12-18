# API HTTP

Todas las respuestas son JSON excepto redirecciones y respuestas vacías de logout.

## Convenciones

- Prefijo: `/api`.
- Mutaciones autenticadas: cabecera `X-CSRF-Token`.
- Sesiones: cookie `__Host-fisioclara-session` o nombre no-secure de desarrollo.
- Pestaña: `X-Fisioclara-Tab-ID`.
- Errores: `{ "error": "mensaje" }`.
- Conflicto de revisión: HTTP 409 y `currentRevision`.

## Salud

### `GET /api/health`

Público. Comprueba PostgreSQL.

Respuesta exitosa:

```json
{"ok":true,"storage":"postgresql"}
```

## OAuth

### `GET|POST /api/auth/google`

Inicia OAuth. POST acepta `tabId`, `returnTo` y opcionalmente `setupToken`.
Requiere PKCE y devuelve una URL de Google.

### `GET /api/auth/google/callback`

Recibe `code`, `state` y errores de Google.

### `GET /api/auth/session`

Devuelve autenticación, correo, nombre, rol y token CSRF de la sesión.

### `POST /api/auth/logout`

Cierra la sesión actual y exige CSRF.

## Estado

### `GET /api/state`

Devuelve la instantánea PostgreSQL del usuario.

### `PUT /api/state`

Body: `{ "state": ..., "expectedRevision": number }`.

Valida el estado completo, protección de períodos cerrados y revisión optimista. Rechaza con `409` el cierre de un período sin cobros, gastos ni aportes registrados.

### `POST /api/state/reset`

Body vacío. Restaura el estado limpio del usuario.

### `POST /api/backup/restore`

Restaurar una copia de seguridad validada.

### `POST /api/periods/closed/delete`

Body: `{ "ids": string[], "expectedRevision": number }`.

Solo elimina períodos cerrados y movimientos dependientes válidos. Devuelve también `deletedAppointmentCount` y `deletedAppointmentIds` asociados a las citas del período eliminado.

### `GET /api/metrics`

Parámetros: `start`, `end`, `period`, `basis`.

Devuelve métricas financieras calculadas por el servidor.

### `POST /api/expenses/formula/preview`

Parámetros: `{ "cantidad": number, "operacion": string, "valorOperacion": number }`.

Calcula una vista previa validada en el servidor del subtotal y fórmula estructurada para gastos variables o por unidad.

### `GET /api/finance/projections`

Parámetros: `start`, `end`, `horizon`, `period`.

Devuelve proyecciones financieras calculadas en el servidor según los períodos activos y el horizonte solicitado.

### `POST /api/tithe/reconcile`

Reconciliar deducciones de diezmo.

### `GET | POST /api/cron/recurring-expenses`

Autenticado exclusivamente mediante `Authorization: Bearer <CRON_SECRET>`. Materializa ocurrencias vencidas de gastos recurrentes en todos los usuarios activos desde tareas programadas (por ejemplo, Vercel Cron).

## Administración

Todas las rutas requieren sesión y rol `admin`.

- `GET /api/admin/users`
- `GET /api/admin/users/{id}/financial-history`
- `PATCH /api/admin/users/{id}` con `{ "status": "activo" | "bloqueado" }`
- `PATCH /api/admin/users/{id}/role` con `{ "role": "admin" | "usuario" }`
- `DELETE /api/admin/users/{id}`

Las operaciones administrativas registran cambios y acceso al historial.
