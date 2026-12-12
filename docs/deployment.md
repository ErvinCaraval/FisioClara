# Desarrollo y producción en planes gratuitos

Esta configuración prepara dos entornos de demostración: Vercel sirve el frontend y Render ejecuta dos APIs gratuitas conectadas a una sola base PostgreSQL gratuita. Las APIs usan esquemas distintos (`fisioclara_development` y `fisioclara_production`), pero comparten la misma base, almacenamiento, credenciales propietarias y ciclo de vida.

**Los nombres `development` y `production` separan despliegues, pero estos planes gratuitos no son apropiados para operar una clínica ni guardar datos reales de pacientes.** Render indica que sus instancias gratuitas son para pruebas y proyectos personales, no para aplicaciones de producción. Las APIs se suspenden tras 15 minutos sin tráfico y el siguiente inicio puede tardar cerca de un minuto. Sus instancias comparten 750 horas activas mensuales por workspace; las horas en que están suspendidas no consumen ese límite. La base PostgreSQL gratuita tiene 1 GB, solo puede haber una activa por workspace y vence a los 30 días; después hay 14 días para actualizarla antes de que Render elimine los datos. Los dos esquemas no proporcionan aislamiento ni respaldo: una pérdida o vencimiento de la base afecta a ambos entornos.

Si agregas un método de pago a Render, algunos excesos de ancho de banda o minutos de compilación pueden generar cargos; sin método de pago, los servicios pueden suspenderse o no permitir nuevos despliegues al alcanzar límites. Vercel Hobby también está limitado por sus términos a uso personal y no comercial. Revisa las condiciones antes de usar estos planes con una clínica. No los uses para información real de pacientes ni como única copia de seguridad. [Términos de Vercel](https://vercel.com/legal/terms) · [Límites de Render Free](https://render.com/docs/free).

## Ramas y flujo

- `development` despliega a `fisioclara-api-development` y al proyecto Vercel de desarrollo.
- `master` despliega a `fisioclara-api-production` y al proyecto Vercel de producción.
- Los pull requests a esas ramas ejecutan `CI`.
- Cada push ejecuta las pruebas; si pasan, GitHub Actions activa el deploy hook de Render y publica el frontend en Vercel.

La rama `development` debe existir en GitHub antes de sincronizar [`render.yaml`](../render.yaml). Render no despliega automáticamente desde Git: lo hace el workflow después de pasar las pruebas. Configura protección de ramas para que los cambios a `master` y `development` requieran el workflow `CI`.

## Render

1. Conecta el repositorio y sincroniza [`render.yaml`](../render.yaml). El Blueprint crea dos servicios web Free y **una sola** base PostgreSQL Free en Ohio. Los tres recursos deben estar en el mismo workspace. Render necesita que existan las ramas `development` y `master`.
2. Crea un Deploy Hook para cada API. Guarda sus URLs como secretos de GitHub `RENDER_DEPLOY_HOOK_DEVELOPMENT` y `RENDER_DEPLOY_HOOK_PRODUCTION`.
3. Configura en cada API las variables marcadas `sync: false`: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI`. Usa la URI exacta del proyecto Vercel correspondiente.
4. Conserva `ipAllowList: []` para que la base no acepte conexiones externas de forma permanente. Para generar el enlace inicial del administrador en el plan gratuito, Render no ofrece Shell: agrega temporalmente a la lista de acceso la IP pública de tu equipo, copia la URL externa de PostgreSQL y, desde una máquina confiable, configúrala en el `database/.env` ignorado por Git como `DATABASE_URL` y `DATABASE_MIGRATIONS_URL`. En ese mismo archivo configura el `PG_SCHEMA`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI` del entorno deseado y ejecuta:

   ```sh
   npm --prefix backend run admin:setup-link
   ```

   Entrega el enlace al propietario y retira inmediatamente la IP de la lista de acceso. La contraseña de la base no debe publicarse ni guardarse en el repositorio. Repite con el otro `PG_SCHEMA` si también necesitas un administrador de desarrollo.

La conexión de aplicación y la de migraciones usan el usuario propietario de la única base compartida. Esto simplifica la demo gratuita, pero no ofrece el aislamiento de credenciales recomendado para producción. Render Free suspende los servicios al agotar las horas gratuitas del workspace; sin método de pago, también suspende servicios o bloquea nuevos despliegues al alcanzar otros límites. No habilites un plan de pago para continuar si no puedes cubrir el costo.

## Vercel

1. Crea dos proyectos Vercel Hobby independientes conectados al mismo repositorio y configura `frontend/` como **Root Directory** en ambos.
2. En el proyecto de desarrollo configura `development` como **Production Branch**; en el proyecto de producción configura `master`. Desactiva los despliegues automáticos por Git en ambos proyectos para que solo GitHub Actions despliegue después de pasar las pruebas.
3. Usa las configuraciones versionadas `vercel.development.json` y `vercel.production.json`; el workflow selecciona la adecuada. Aunque el workflow usa el destino `--prod` en ambos comandos, cada entorno es un proyecto Vercel distinto, así que `--prod` publica en el dominio estable de ese proyecto. Configura Node.js 24.x.

Puedes usar los dominios gratuitos `*.vercel.app`. Registra la URI exacta `https://<dominio-vercel>/api/auth/google/callback` como URI de redirección autorizada en el cliente OAuth de Google correspondiente y configura ese mismo valor en `GOOGLE_REDIRECT_URI` de la API. Los manifiestos asumen que Render asigna `fisioclara-api-development.onrender.com` y `fisioclara-api-production.onrender.com`; si los nombres cambian, actualízalos antes del despliegue.

## GitHub Actions

Guarda estos **repository secrets** en `Settings > Secrets and variables > Actions`:

- `RENDER_DEPLOY_HOOK_DEVELOPMENT`
- `RENDER_DEPLOY_HOOK_PRODUCTION`
- `VERCEL_PROJECT_ID_DEVELOPMENT`
- `VERCEL_PROJECT_ID_PRODUCTION`
- `VERCEL_ORG_ID`
- `VERCEL_TOKEN`

El workflow no requiere GitHub Environments. Usa Vercel CLI 69.1.0 fijado para que los despliegues sean reproducibles. El plan gratuito de GitHub incluye minutos limitados para Actions, así que vigila su consumo. Los límites actuales se describen en [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions). No guardes tokens, URLs con contraseñas ni archivos `.env` en Git.

### Dónde obtener los secretos

- `RENDER_DEPLOY_HOOK_DEVELOPMENT` y `RENDER_DEPLOY_HOOK_PRODUCTION`: en Render, abre cada servicio web y ve a **Settings > Deploy Hook**. Crea y copia un hook distinto para cada servicio; cada URL funciona como un secreto.
- `VERCEL_PROJECT_ID_DEVELOPMENT` y `VERCEL_PROJECT_ID_PRODUCTION`: en el proyecto Vercel correspondiente, ve a **Settings > General > Project ID**.
- `VERCEL_ORG_ID`: ejecuta `npx vercel@69.1.0 link` desde `frontend/`, selecciona el equipo y uno de los proyectos, y copia `orgId` desde `frontend/.vercel/project.json`. Ese archivo está ignorado por Git.
- `VERCEL_TOKEN`: crea un token desde la configuración de tu cuenta Vercel, con acceso al equipo que contiene ambos proyectos.

Añade esos seis valores como **repository secrets** de GitHub con los nombres exactos de la lista anterior. No los añadas a `database/.env`: GitHub Actions no lee ese archivo local. Las variables `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI` sí se configuran directamente en las variables de entorno de cada API en Render.
