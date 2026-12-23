# Despliegue conjunto en Vercel + Neon

FisioClara está preparado para desplegarse **completo (frontend estático + API serverless)** en un único proyecto de Vercel conectado a Neon PostgreSQL.

## Organización de archivos

- `package.json` (raíz): declara Node 24 (`24.x`), dependencias de ejecución (`pg`, `google-auth-library`) y los scripts `build` / `vercel-build`.
- `vercel.json`: configura la compilación de `frontend/dist/`, reescrituras SPA (`/resumen`, `/agenda`, `/dinero`, `/historial`, `/admin`), enrutamiento `/api/*` hacia `api/index.js`, cron diario de gastos recurrentes y encabezados de seguridad.
- La función API se despliega en São Paulo (`gru1`) para quedar en la misma región que el proyecto Neon de producción (`aws-sa-east-1`).
- `api/index.js`: único punto de entrada serverless de Vercel; delega completamente en `backend/src/vercel.js`.
- `backend/src/vercel.js`: inicializa y reutiliza el pool PostgreSQL entre invocaciones calientes y resuelve automáticamente `GOOGLE_REDIRECT_URI` en despliegues HTTPS cuando no se especifica una URL fija.
- `backend/src/auth/google.js`: cifra y autentica el parámetro `state` de OAuth con AES-256-GCM para funcionar de forma transparente entre distintas instancias serverless.

## Variables de entorno en Vercel

Configura en **Project Settings -> Environment Variables**:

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

## Pasos para desplegar

1. Sincroniza migraciones en Neon antes o después de desplegar cambios de esquema:
   ```sh
   npm run db:migrate:neon
   ```
2. Conecta el repositorio en Vercel o usa Vercel CLI (`vercel --prod`).
3. Agrega en Google Cloud Console (`OAuth 2.0 Client ID`):
   - **Origen autorizado**: `https://tu-dominio.vercel.app`
   - **URI de redireccionamiento autorizado**: `https://tu-dominio.vercel.app/api/auth/google/callback`

## Flujo automático por rama

El repositorio `ErvinCaraval/FisioClara` está conectado a dos proyectos Vercel:

- `development` despliega en `fisioclara-desarrollo` y usa la base de pruebas de Render.
- `master` despliega en `fisioclara-api` y usa la base de producción de Neon.

Al subir un commit a cualquiera de esas ramas, Vercel crea el despliegue automáticamente. `vercel-deployment-status.yml` espera que `/api/health` confirme el SHA exacto del commit y PostgreSQL activo; entonces GitHub registra el resultado en **Deployments**, separado en los entornos `development-vercel` y `production-vercel`. El workflow usa el `GITHUB_TOKEN` con permiso `deployments: write`; no requiere guardar tokens de Vercel ni credenciales de base de datos en GitHub.

GitHub Actions también ejecuta `branch-validation.yml` y `database-schema.yml` en ambas ramas; la suite completa de QA se ejecuta en los pull requests y en `master`.

Las variables de conexión permanecen configuradas en cada proyecto Vercel, no en GitHub. El backend aplica las migraciones pendientes al inicializarse usando el `DATABASE_MIGRATIONS_URL` de ese proyecto; así, cada rama apunta a su base asignada. Prueba primero en `development` y luego integra a `master` para producción.
