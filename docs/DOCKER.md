# Docker de FisioClara

## Arquitectura

- `postgres`: PostgreSQL 17 con datos persistentes en el volumen `postgres-data`.
- `fisioclara-database`: imagen PostgreSQL propia que incluye `database/schema.sql` para inicializar bases nuevas.
- `backend`: API Node.js 24 en el puerto interno `4175`. Ejecuta las migraciones al iniciar.
- `frontend`: distribución estática construida por el proyecto y servida por nginx en el puerto interno `8080`. nginx redirige `/api` al backend.

El frontend nunca usa el nombre interno `backend` como dirección en el navegador. Todas las llamadas usan rutas `/api` relativas y nginx las redirige dentro de la red de Docker.

## Archivos

- `backend/Dockerfile`: imagen de producción del backend.
- `backend/.dockerignore`: excluye secretos y artefactos locales.
- `frontend/Dockerfile`: construye `frontend/dist/` y sirve archivos estáticos.
- `frontend/nginx.conf`: rutas de aplicación y proxy `/api`.
- `frontend/.dockerignore`: excluye dependencias, builds y secretos.
- `compose.yaml`: stack completo de desarrollo, con un perfil opcional para el proxy HTTPS local.
- `compose.production.yaml`: stack de producción con imágenes publicadas y el mismo perfil opcional de proxy local.
- `database/compose.yaml`: alternativa independiente que inicia PostgreSQL y pgAdmin; no reemplaza los stacks completos.

## Configuración inicial

Configure las variables de esta sección en el archivo `.env` de la raíz. Si el archivo todavía no existe, créelo allí:

```sh
touch .env
```

Si `.env` ya existe, consérvelo y agregue las claves necesarias sin sobrescribir sus credenciales. Compose y los procesos de servidor lo leen; las pruebas E2E lo cargan para el backend temporal. No confirme `.env`; el repositorio lo excluye mediante `.gitignore`.

Variables principales:

- `POSTGRES_PASSWORD`: contraseña real de PostgreSQL.
- `POSTGRES_USER`, `POSTGRES_DB`: rol y base de datos.
- `POSTGRES_PORT`: puerto PostgreSQL publicado en el host.
- `FRONTEND_PORT`: puerto público del frontend.
- `FISIOCLARA_AUTH_REQUIRED`: autenticación Google; debe permanecer en `true` en producción.
- `FISIOCLARA_ALLOWED_EMAIL`: correo inicialmente autorizado.
- `FISIOCLARA_INITIAL_ADMIN_EMAIL`: correo Google verificado que será el primer administrador si todavía no existe uno activo.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`: configuración OAuth.
- `DOCKERHUB_USERNAME`: usuario real de Docker Hub, no el correo.
- `IMAGE_TAG`: etiqueta de las imágenes.

Por defecto, el frontend queda en `http://127.0.0.1:8080`. Para OAuth local, configure y registre en Google Cloud `https://localhost:4173/api/auth/google/callback`. Si esa URI está en `.env`, `run-production.sh` y `run-development.sh` generan un certificado local (autofirmado) y activan el perfil `local-https` del Compose correspondiente, que añade el proxy en el puerto 4173 hacia el frontend y la API. El script imprime la URL efectiva. El navegador puede mostrar una advertencia por el certificado local; en producción use un certificado confiable y el dominio HTTPS real.

## Construcción y ejecución local

Para ejecutar el Compose de desarrollo con el `.env` raíz y construir las imágenes en segundo plano:

```sh
./run-development.sh
```

Este iniciador usa el proyecto aislado `fisioclara-dev`, por lo que su volumen de PostgreSQL no comparte los datos de producción. Si `.env` configura el callback HTTPS local, también crea el certificado de prueba y activa el perfil `local-https`. Espera a que los servicios estén listos, imprime el enlace del frontend y deja los contenedores ejecutándose en segundo plano.
Desconecte producción antes de iniciar desarrollo si ambos usan los puertos predeterminados.

También se puede iniciar directamente sin el proxy HTTPS local:

```sh
docker compose --env-file .env --project-name fisioclara-dev up --build --detach --wait
```

Si necesita el proxy local, agregue `--profile local-https` al comando `up`. Consulte los logs con `docker compose --env-file .env --project-name fisioclara-dev logs -f`; para incluir el proxy, agregue también `--profile local-https`. Detenga desarrollo con `docker compose --env-file .env --project-name fisioclara-dev --profile local-https down`, que conserva los datos.

Verificaciones:

```sh
curl --noproxy '*' http://127.0.0.1:8080/
curl --noproxy '*' http://127.0.0.1:8080/api/health
docker compose --env-file .env --project-name fisioclara-dev exec postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

El backend aplica las migraciones automáticamente al iniciarse. PostgreSQL conserva los datos en `postgres-data`.

## Detención y reconstrucción

```sh
docker compose --env-file .env --project-name fisioclara-dev --profile local-https stop
docker compose --env-file .env --project-name fisioclara-dev --profile local-https start
docker compose --env-file .env --project-name fisioclara-dev --profile local-https restart
docker compose --env-file .env --project-name fisioclara-dev --profile local-https down
docker compose --env-file .env --project-name fisioclara-dev --profile local-https down --volumes
```

No use `down --volumes` a menos que quiera eliminar definitivamente los datos.

Para eliminar contenedores, redes y todos los volúmenes de datos de producción y desarrollo de FisioClara:

```sh
./remove-fisioclara.sh
```

El script pide escribir `ELIMINAR` antes de continuar. Solo afecta los proyectos Compose `fisioclara` y `fisioclara-dev`; conserva las imágenes y los recursos de otros proyectos.

Reconstruir una sola imagen:

```sh
docker compose --env-file .env --project-name fisioclara-dev build backend
docker compose --env-file .env --project-name fisioclara-dev build frontend
docker compose --env-file .env --project-name fisioclara-dev up -d --build
```

## Docker Hub

Primero determine el usuario real de Docker Hub en https://hub.docker.com. No use el correo como nombre de usuario.

Para publicar PostgreSQL, backend y frontend sin pgAdmin, use el script incluido:

```sh
./publish-dockerhub.sh
```

El script solicita el usuario si falta y la contraseña sin mostrarla ni guardarla en archivos.
Puede definirlos previamente en `.env` o pasar el usuario como argumento:

```sh
./publish-dockerhub.sh ervincaravaliibarra
```

Autenticación manual con usuario y contraseña:

```sh
docker login
```

Configure el usuario en `.env` para Compose y expórtelo en la terminal para los comandos `docker tag`:

```sh
export DOCKERHUB_USERNAME=usuario_real
docker compose build backend frontend
docker tag fisioclara-backend:latest "$DOCKERHUB_USERNAME/fisioclara-backend:latest"
docker tag fisioclara-frontend:latest "$DOCKERHUB_USERNAME/fisioclara-frontend:latest"
docker push "$DOCKERHUB_USERNAME/fisioclara-backend:latest"
docker push "$DOCKERHUB_USERNAME/fisioclara-frontend:latest"
```

Construya y publique también la imagen de base de datos:

```sh
docker compose build postgres
docker tag fisioclara-database:latest "$DOCKERHUB_USERNAME/fisioclara-database:latest"
docker push "$DOCKERHUB_USERNAME/fisioclara-database:latest"
```

Compose genera nombres internos según el proyecto. También puede etiquetar con una versión:

```sh
export IMAGE_TAG=1.0.0
docker tag fisioclara-backend:latest "$DOCKERHUB_USERNAME/fisioclara-backend:$IMAGE_TAG"
docker tag fisioclara-frontend:latest "$DOCKERHUB_USERNAME/fisioclara-frontend:$IMAGE_TAG"
docker push "$DOCKERHUB_USERNAME/fisioclara-backend:$IMAGE_TAG"
docker push "$DOCKERHUB_USERNAME/fisioclara-frontend:$IMAGE_TAG"
docker tag fisioclara-database:latest "$DOCKERHUB_USERNAME/fisioclara-database:$IMAGE_TAG"
docker push "$DOCKERHUB_USERNAME/fisioclara-database:$IMAGE_TAG"
```

No publique hasta haber ejecutado `docker compose build` y las pruebas indicadas en [README.md](./README.md).

## Despliegue remoto

En el servidor, copie únicamente estos archivos:

- `compose.production.yaml`
- `.env`
- `run-production.sh` (solo si quiere usar el iniciador automático)

Luego:

```sh
docker login
docker compose --env-file .env --project-name fisioclara -f compose.production.yaml pull
docker compose --env-file .env --project-name fisioclara -f compose.production.yaml up --detach --wait
```

También se puede automatizar la descarga e inicio en segundo plano con:

```sh
./run-production.sh
```

El script `run-production.sh` usa `.env` y `compose.production.yaml`; descarga las imágenes de Docker Hub, no las construye. Espera a que los servicios estén listos, imprime el enlace del frontend y deja los contenedores ejecutándose en segundo plano. Consulta sus logs con `docker compose --env-file .env --project-name fisioclara -f compose.production.yaml logs -f`.

En producción, defina obligatoriamente:

```dotenv
POSTGRES_PASSWORD=contraseña_segura
DOCKERHUB_USERNAME=usuario_real
IMAGE_TAG=latest
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://dominio.example/api/auth/google/callback
FISIOCLARA_ALLOWED_EMAIL=usuario@example.com
FISIOCLARA_INITIAL_ADMIN_EMAIL=admin@example.com
FISIOCLARA_AUTH_REQUIRED=true
FISIOCLARA_SECURE_COOKIES=true
```

El servidor no necesita el código fuente ni herramientas de compilación.

## Persistencia y migraciones

Respalde el volumen PostgreSQL con `pg_dump`, no copiando archivos mientras PostgreSQL está activo. Este ejemplo selecciona producción explícitamente:

```sh
docker compose --env-file .env --project-name fisioclara -f compose.production.yaml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > fisioclara.sql
```

Para respaldar desarrollo, use `--project-name fisioclara-dev -f compose.yaml` en lugar de los argumentos de proyecto y archivo de producción. Restaure solo en una base vacía o en una instancia preparada para restauración; conserve y verifique un respaldo antes de reemplazar datos:

```sh
docker compose --env-file .env --project-name fisioclara -f compose.production.yaml exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < fisioclara.sql
```

Las migraciones se ejecutan desde el backend mediante el código existente de `database/src/migrations.js`.

## Solución de problemas

### El backend no inicia

```sh
docker compose --env-file .env --project-name fisioclara-dev -f compose.yaml logs backend
docker compose --env-file .env --project-name fisioclara-dev -f compose.yaml exec postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

Estos comandos seleccionan desarrollo. Para producción, use `--project-name fisioclara -f compose.production.yaml`. Compruebe `DATABASE_URL` y `DATABASE_MIGRATIONS_URL`.

### El frontend no comunica con el backend

```sh
docker compose --env-file .env --project-name fisioclara-dev -f compose.yaml logs frontend
curl --noproxy '*' -i http://127.0.0.1:8080/api/health
```

Las peticiones deben usar `/api`, no `backend:4175` desde el navegador.

### Contenedor reiniciándose

```sh
docker compose --env-file .env --project-name fisioclara-dev -f compose.yaml ps
docker compose --env-file .env --project-name fisioclara-dev -f compose.yaml logs --tail=100 backend
docker compose --env-file .env --project-name fisioclara-dev -f compose.yaml logs --tail=100 postgres
```

### Verificación de reinicio y recuperación

```sh
docker compose --env-file .env --project-name fisioclara-dev --profile local-https -f compose.yaml restart backend frontend postgres
docker compose --env-file .env --project-name fisioclara-dev --profile local-https -f compose.yaml ps
docker compose --env-file .env --project-name fisioclara-dev --profile local-https -f compose.yaml exec postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```
