# Documentación del código propio

Este índice describe el propósito de los módulos propios. Los símbolos exportados conservan JSDoc o docstrings en los módulos que requieren contratos reutilizables.

## Backend

- `backend/src/server.js`: arranque HTTP/HTTPS, base de datos, recurrencias y cierre controlado.
- `backend/src/vercel.js`: adaptador serverless para Vercel Functions con caché cálido de conexiones y detección de origen HTTPS.
- `backend/src/router.js`: rutas HTTP, errores y límites de tasa.
- `backend/src/routes/api.js`: endpoints REST y orquestación de permisos/datos.
- `backend/src/routes/admin.js`: rutas administrativas de usuarios, aprobaciones y auditoría de acceso.
- `backend/src/routes/closed-periods.js`: eliminación transaccional de períodos cerrados y limpieza de citas dependientes.
- `backend/src/routes/cron.js`: endpoint protegido por `CRON_SECRET` para procesar gastos recurrentes en despliegues serverless.
- `api/index.js`: punto de entrada único de Vercel Functions (`/api/*`), que delega en `backend/src/vercel.js`.
- `backend/src/period-appointments.js`: filtrado y recorte seguro de citas y series recurrentes asociadas a períodos.
- `backend/src/config.js`: variables de entorno y validación de configuración.
- `backend/src/auth/google.js`: OAuth Google, sesiones, CSRF y tablas de usuario.
- `backend/src/http/`: autorización por clave, lectura JSON y respuestas.
- `backend/src/finance/`: calendario, métricas, fórmulas de gastos, proyecciones, diezmos y gastos recurrentes.
- `backend/src/validation/`: validación estructural y financiera.

## Base de datos

- `database/src/postgres.js`: pool PostgreSQL, migraciones, tenants y API de persistencia.
- `database/src/migrations.js`: orden y transacción de migraciones.
- `database/src/schema-loader.js`: carga de módulos base.
- `database/src/state/read*.js`: lectura relacional y conversión a estado de aplicación.
- `database/src/state/write*.js`: escritura relacional y protección de relaciones.
- `database/migrations/*.sql`: cambio incremental aplicado una sola vez.
- `database/scripts/migrate-neon.mjs`: sincronización no destructiva de migraciones en Neon (esquema `public` y tenants activos).

## Frontend

- `frontend/src/main.js`: arranque PWA y sincronización inicial.
- `frontend/src/admin.js`: portal administrativo.
- `frontend/src/core/`: API, almacenamiento, router, tema y periodos.
- `frontend/src/controllers/`: coordinadores de vistas y modales.
- `frontend/src/presenters/`: modelos preparados para renderizado.
- `frontend/src/views/`: renderizado de HTML mediante plantillas.
- `frontend/src/domain/`: reglas y cálculos independientes de controles.
- `frontend/src/ui/`: diálogos y notificaciones.
- `frontend/templates/`: fragmentos HTML y páginas.
- `frontend/assets/`: CSS e iconos.

## Infraestructura y operaciones

- `docker/compose/*.yaml`: desarrollo, producción y herramientas independientes.
- `scripts/*.sh`: ejecución, publicación y limpieza.
- `database/scripts/verify-schema-docker.sh`: generación y verificación nativa del esquema.
- `.github/workflows/`: automatizaciones de CI.
