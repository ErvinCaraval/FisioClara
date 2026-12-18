# FisioClara

FisioClara es una aplicación web progresiva para administrar la agenda de una consulta de fisioterapia y su operación financiera: pacientes, servicios, citas, cobros, gastos, apartados y períodos cerrados. El frontend se sirve por separado del backend; PostgreSQL conserva el estado de la aplicación.

## Inicio rápido

### Desarrollo

1. Instala Docker Engine con Docker Compose y crea `.env.development` en la raíz a partir de `.env.example`. Consulta [DOCKER.md](./DOCKER.md) para las variables necesarias; no compartas ni confirmes ese archivo.
2. Desde la raíz, ejecuta:

   ```sh
   ./scripts/run-development.sh
   ```

El script construye las imágenes, inicia los servicios en segundo plano, espera a que estén listos y muestra el enlace del frontend. Si el callback de Google OAuth es `https://localhost:4173/api/auth/google/callback`, también configura el proxy HTTPS local.

Para ver los logs:

```sh
docker compose --env-file .env.development --project-name fisioclara-dev -f docker/compose/compose.yaml logs -f
```

Para detener desarrollo sin borrar los datos:

```sh
docker compose --env-file .env.development --project-name fisioclara-dev --profile local-https -f docker/compose/compose.yaml down
```

### Producción

Configura `.env.production` a partir de `.env.example` y define las credenciales de Docker Hub, PostgreSQL y OAuth con un dominio HTTPS real. Usa credenciales diferentes a las de desarrollo. Desde la raíz, ejecuta:

```sh
./scripts/run-production.sh
```

El script descarga las imágenes publicadas, inicia los servicios en segundo plano, espera a que estén listos y muestra el enlace del frontend. Para consultar logs:

```sh
docker compose --env-file .env.production --project-name fisioclara -f docker/compose/compose.production.yaml logs -f
```

Publica nuevas imágenes con `./scripts/publish-dockerhub.sh`. Para eliminar los contenedores y los volúmenes de datos de ambos entornos existe `./scripts/remove-fisioclara.sh`; pide confirmación y borra los datos de forma irreversible.

### Neon PostgreSQL

El contexto local de Neon se guarda en `database/.neon` (ignorado por Git) y la política del proyecto está en `database/neon.ts`, con sus dependencias dentro del paquete `database/`. Revisa cualquier cambio de política antes de aplicarlo:

```sh
npm --prefix database run neon:plan
npm --prefix database run neon:deploy
```

El backend usa `pg`: `DATABASE_URL` (pooler) para las consultas de la aplicación y `DATABASE_URL_UNPOOLED` (directa) para las migraciones. Para ejecutar la aplicación localmente contra Neon, abre dos terminales:

```sh
npm --prefix backend run start:neon
npm --prefix frontend run dev:neon
```

Los scripts `.sh` del proyecto solo orquestan Docker Compose; no crean manifiestos npm. La raíz conserva un `package.json` con scripts generales y dependencias compartidas; `frontend/`, `backend/` y `database/` también tienen sus propios manifiestos. Los paquetes que usan `package-lock.json` lo mantienen junto al manifiesto para fijar las dependencias. Neon proporciona PostgreSQL, no aloja el frontend ni el backend. Para producción, configura las variables como secretos del proveedor donde alojes la aplicación.

## Arquitectura

```text
Navegador → frontend (Nginx/Vite) → API Node.js → PostgreSQL
```

El frontend envía las llamadas al mismo origen bajo `/api`; Nginx o Vite las reenvía al backend. El backend valida las solicitudes, aplica las reglas del dominio, administra las sesiones de Google y persiste los datos mediante el adaptador PostgreSQL. El backend ejecuta las migraciones pendientes al iniciar.

| Componente | Responsabilidad |
| --- | --- |
| `frontend/` | PWA, vistas, controladores, presentadores, reglas de interfaz, plantillas, estilos y exportaciones. |
| `backend/` | API HTTP, autenticación, autorización, validación y cálculos financieros del servidor. |
| `database/` | Esquema relacional, migraciones y adaptador de PostgreSQL. |
| `tests/` | Pruebas unitarias por componente y pruebas E2E de Playwright. |
| `docker/compose/` | Manifiestos Compose de desarrollo, producción y PostgreSQL/pgAdmin independiente. |
| `docker/` | Configuración Nginx del proxy HTTPS local. |
| `scripts/` | Iniciadores de entornos, publicación de imágenes y limpieza. |
| `docs/` | Guías funcionales, técnicas, de desarrollo y despliegue. |

El Compose de desarrollo (`docker/compose/compose.yaml`) construye desde el código local. El de producción (`docker/compose/compose.production.yaml`) usa imágenes publicadas. Todos los manifiestos Compose están en `docker/compose/` y los iniciadores en `scripts/`. El perfil opcional `local-https` habilita el proxy para OAuth local; los scripts lo activan cuando corresponde. La persistencia de PostgreSQL queda aislada por proyecto Compose.

## Desarrollo y verificaciones

Instala las dependencias de cada paquete una vez:

```sh
npm --prefix database ci
npm --prefix backend ci
npm --prefix frontend ci
```

Desde la raíz, ejecuta las comprobaciones:

```sh
npm --prefix database run check
npm --prefix database test
npm --prefix backend test
npm --prefix frontend test
npm --prefix frontend run build
```

Las pruebas de `database` y `backend` se conectan a PostgreSQL; ejecútalas contra una base de pruebas desechable, nunca contra producción. Las pruebas unitarias del frontend y el build no requieren la base activa.

Las pruebas E2E requieren PostgreSQL accesible con la configuración de `.env.development` y Chromium disponible:

```sh
npm --prefix frontend run test:e2e
```

El `package.json` de la raíz no configura workspaces npm; cada componente conserva scripts y dependencias propias, que se ejecutan con `npm --prefix`.

## Documentación

- [DOCKER.md](./DOCKER.md): Compose, variables de entorno, HTTPS local, publicación, despliegue, respaldos y solución de problemas.
- [Informes QA y pruebas](./qa/TEST_EXECUTION_REPORT.md): resultados, defectos, regresiones, inventario y casos de prueba.
- [Informes de diseño](./design/INFORME_TRANSFORMACION_MATERIAL_DESIGN_3.md): transformación Material Design 3 y rediseño premium.
