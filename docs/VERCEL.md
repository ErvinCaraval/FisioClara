# Despliegue en Vercel con bases separadas

FisioClara despliega el frontend estático y la API serverless en dos proyectos Vercel: `fisioclara-desarrollo` usa PostgreSQL de desarrollo en Render y `fisioclara-api` usa Neon PostgreSQL de producción.

## Organización de archivos

- `package.json` (raíz): declara Node 24 (`24.x`), dependencias de ejecución (`pg`, `google-auth-library`) y los scripts `build` / `vercel-build`.
- `vercel.json`: configura la compilación de `frontend/dist/`, reescrituras SPA (`/resumen`, `/agenda`, `/dinero`, `/historial`, `/admin`), enrutamiento `/api/*` hacia `api/index.js`, cron diario de gastos recurrentes y encabezados de seguridad.
- La función API se despliega en São Paulo (`gru1`) para quedar en la misma región que el proyecto Neon de producción (`aws-sa-east-1`).
- `api/index.js`: único punto de entrada serverless de Vercel; delega completamente en `backend/src/vercel.js`.
- `backend/src/vercel.js`: inicializa y reutiliza el pool PostgreSQL entre invocaciones calientes y resuelve automáticamente `GOOGLE_REDIRECT_URI` en despliegues HTTPS cuando no se especifica una URL fija.
- `backend/src/auth/google.js`: cifra y autentica el parámetro `state` de OAuth con AES-256-GCM para funcionar de forma transparente entre distintas instancias serverless.

## Variables de entorno en Vercel

Configura las variables de runtime en ambos proyectos; usa la base de Render en desarrollo y Neon en producción. Las migraciones automáticas de GitHub Actions usan una conexión directa independiente guardada como `DATABASE_MIGRATIONS_URL` en cada GitHub Environment.

En **Project Settings -> Environment Variables** del proyecto de producción:

- `NODE_ENV=production`
- `VERCEL=1` (asignada automáticamente por Vercel)
- `DATABASE_URL` (cadena pooled de Neon con `?sslmode=verify-full`)
- `DATABASE_URL_UNPOOLED` (cadena directa sin pooler de Neon para migraciones)
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI` (ejemplo: `https://tu-proyecto.vercel.app/api/auth/google/callback`)
- `FISIOCLARA_SECURE_COOKIES=true`
- `FISIOCLARA_INITIAL_ADMIN_EMAIL` (opcional para primer administrador)
- `CRON_SECRET` (secreto aleatorio usado automáticamente por Vercel Cron en `/api/cron/recurring-expenses`)

## Flujos de despliegue y migración

Los despliegues de `development` y `master` se coordinan desde GitHub Actions:

1. Las PR hacia `development` y `master` ejecutan `branch-validation.yml` y `qa-suite.yml`.
2. Cada push a `development` inicia `deploy-development.yml`, que vuelve a ejecutar ambos workflows como requisitos. El despliegue no comienza hasta que los dos terminen correctamente.
3. Después de la verificación en desarrollo, los cambios se promueven mediante una PR revisada y fusionada manualmente a `master`; no hay fusión automática a producción.
4. El push resultante a `master` ejecuta `deploy-production.yml`, que vuelve a exigir ambos workflows antes de migrar Neon y desplegar producción.
5. El workflow de despliegue comprueba el esquema, construye la aplicación, aplica las migraciones pendientes con la conexión directa del entorno y luego despliega el artefacto preconstruido al proyecto Vercel correspondiente. `vercel-deployment-status.yml` espera a que la URL estable responda con la API saludable y PostgreSQL activo.

Configura estos **secrets en GitHub Environments**:

- Environment `development-vercel`: `DATABASE_MIGRATIONS_URL` de la base de desarrollo en Render, más `VERCEL_TOKEN`, `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID` del proyecto `fisioclara-desarrollo`.
- Environment `production-vercel`: `DATABASE_MIGRATIONS_URL` directa de Neon, más `VERCEL_TOKEN`, `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID` del proyecto `fisioclara-api`.

La conexión de migración debe ser directa (sin pooler en Neon). Los valores de base de datos y Vercel se mantienen en el environment correspondiente y no se guardan en el repositorio. Para producción, configura revisores requeridos en el environment `production-vercel` si quieres una aprobación humana antes de migrar y publicar.

Estos workflows despliegan mediante Vercel CLI; desactiva o excluye los despliegues automáticos por Git de ambos proyectos Vercel para evitar un segundo despliegue que se adelante a las migraciones. El backend también conserva su inicialización de esquema como protección, pero el flujo explícito de release aplica migraciones antes de publicar la nueva aplicación.

Para activarlos, integra primero los archivos de workflow a `master`, crea los dos GitHub Environments y configura sus secrets y protecciones. Configura las reglas de `development` y `master` para requerir las comprobaciones de PR antes de permitir la fusión. Cada push a `development` ejecuta validación y QA antes de migrar Render y desplegar desarrollo. Solo una PR aprobada y fusionada a `master` inicia el pipeline de producción, que vuelve a ejecutar validación y QA antes de migrar Neon y desplegar. Los workflows fallan antes de migrar si falta cualquiera de las credenciales requeridas.

Para una operación manual de sincronización de Neon sigue disponible:
```sh
npm run db:migrate:neon
```

Agrega en Google Cloud Console (`OAuth 2.0 Client ID`):
   - **Origen autorizado**: `https://tu-dominio.vercel.app`
   - **URI de redireccionamiento autorizado**: `https://tu-dominio.vercel.app/api/auth/google/callback`

Los workflows de validación y QA son requisitos del despliegue: el flujo usa el secreto de base de datos del Environment de GitHub seleccionado, no el runtime de Vercel, para aplicar migraciones.
