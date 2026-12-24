# API HTTP

Todas las respuestas son JSON excepto redirecciones y respuestas vacías de logouthh.

## Convenciones

- Prefijo: `/api`.
- Mutaciones autenticadas: cabecera `X-CSRF-Token`.
- Sesiones: cookie `HttpOnly` con nombre derivado del hash de `X-Fisioclara-Tab-ID`; en producción usa el prefijo `__Host-fisioclara-session-`.
- Pestaña: `X-Fisioclara-Tab-ID`, usada para seleccionar y validar la sesión de esa pestaña.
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

Valida el estado completo, protección de períodos cerrados y revisión optimista. Rechaza con `409` el cierre anticipado de un período cuyo fin todavía no llega, el cierre de un período que no tenga al menos un ingreso o un gasto registrado, y la creación o el cambio de fecha de citas dentro de períodos cerrados. Las citas ya existentes se conservan y pueden actualizarse sin cambiar su fecha; los aportes por sí solos no habilitan el cierre.

Los gastos vinculados a un período deben conservar su fecha de ocurrencia dentro de ese rango y coincidente con `fecha`. Las frecuencias y las ocurrencias de gastos programados se validan con el mismo calendario compartido que usa el frontend.

### `POST /api/state/reset`

Body vacío. Restaura el estado limpio del usuario.

### `POST /api/backup/restore`

Restaurar una copia de seguridad validada. También rechaza citas nuevas o movidas a fechas dentro de períodos cerrados y cierres anticipados.

### `POST /api/periods/closed/delete`

Body: `{ "ids": string[], "expectedRevision": number }`.

Elimina períodos cerrados y sus movimientos financieros dependientes válidos, pero conserva todas las citas de Agenda e historial. La respuesta incluye `preservedAppointmentCount`.

### `GET /api/metrics`

Parámetros: `start`, `end`, `period`, `basis`.

Devuelve métricas financieras calculadas por el servidor.

### `POST /api/expenses/formula/preview`

Parámetros: `{ "cantidad": number, "operacion": string, "valorOperacion": number }`.

Calcula una vista previa validada en el servidor del subtotal y fórmula estructurada para gastos variables o por unidad.

### `GET /api/finance/projections`

Parámetros opcionales: `periods` (1 al historial compatible disponible) y `horizon` (1 a 6). La interfaz envía además `referenceStart`, `referenceEnd`, `referenceOption`, `referenceMode`, `referenceInterval`, `referenceAnchor` y, si está configurado, `weekStartDay`.

Usa el rango y la frecuencia seleccionados como referencia: entrena con períodos cerrados compatibles anteriores al rango (e incluye el rango activo si ya está cerrado) y proyecta los siguientes ciclos con sus límites de calendario, ancla o rango exacto. Los días de distinta duración se normalizan por día y se vuelven a escalar para cada ciclo futuro. La respuesta incluye métricas y error retrospectivo, rangos de ingresos, gastos y resultado operativo; escenarios con diezmo y apartados; desglose por fuente de ingreso y categoría de gasto; y compromisos recurrentes, pagos pendientes y citas potenciales separados de los ingresos previstos.

El modelo es una tendencia estadística robusta con validación retrospectiva; no pretende ser una red neuronal ni una probabilidad garantizada. Las cifras se recalculan con el estado financiero actual y no se persisten ni se envían a servicios externos. El resultado representa el flujo neto del período, no efectivo disponible, porque el estado de la aplicación no incluye un saldo inicial de caja. Si no hay observaciones para estimar la asistencia o el cobro de citas, el endpoint devuelve esos valores como no estimados en lugar de aplicar porcentajes supuestos.

### `POST /api/tithe/reconcile`

Reconciliar deducciones de diezmo.

### `GET | POST /api/cron/recurring-expenses`

Autenticado exclusivamente mediante `Authorization: Bearer <CRON_SECRET>`. Materializa ocurrencias vencidas de gastos recurrentes en todos los usuarios activos desde tareas programadas (por ejemplo, Vercel Cron). Las programaciones vinculadas a un período usan su rango y frecuencia guardados, conservan el período en cada gasto generado y no producen ocurrencias fuera del rango ni después del cierre. Las programaciones heredadas sin período mantienen el comportamiento anterior.

## Administración

Todas las rutas requieren sesión y rol `admin`.

- `GET /api/admin/users`
- `GET /api/admin/users/{id}/financial-history`
- `PATCH /api/admin/users/{id}` con `{ "status": "activo" | "bloqueado" }`
- `PATCH /api/admin/users/{id}/role` con `{ "role": "admin" | "usuario" }`
- `DELETE /api/admin/users/{id}`

Las operaciones administrativas registran cambios y acceso al historial.
