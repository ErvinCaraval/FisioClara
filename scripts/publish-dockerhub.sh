#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
COMPOSE_FILE="$ROOT/docker/compose/compose.yaml"
ENV_FILE="$ROOT/.env.docker.production"
BUILD_ENV_FILE="$ROOT/.env.docker.development"
cd "$ROOT"

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: falta .env.docker.production en la raiz." >&2
  exit 1
fi
if [ ! -f "$BUILD_ENV_FILE" ]; then
  echo "Error: falta .env.docker.development para construir las imagenes." >&2
  exit 1
fi

read_env_value() {
  local key="$1"
  local value

  value=$(awk -F= -v key="$key" '$1 == key { sub(/^[^=]*=/, ""); result = $0 } END { print result }' "$ENV_FILE")
  value=${value%$'\r'}
  value=${value#\"}
  value=${value%\"}
  value=${value#\'}
  value=${value%\'}
  value=${value%%#*}
  value=$(printf '%s' "$value" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
  printf '%s' "$value"
}

FILE_DOCKERHUB_USERNAME=$(read_env_value DOCKERHUB_USERNAME)
FILE_IMAGE_TAG=$(read_env_value IMAGE_TAG)
DOCKERHUB_USERNAME=${DOCKERHUB_USERNAME:-${FILE_DOCKERHUB_USERNAME:-${1:-}}}
IMAGE_TAG=${IMAGE_TAG:-${FILE_IMAGE_TAG:-${2:-}}}
DOCKERHUB_ACCESS_TOKEN=${DOCKERHUB_ACCESS_TOKEN:-$(read_env_value DOCKERHUB_ACCESS_TOKEN)}

if [ -z "$DOCKERHUB_USERNAME" ]; then
  printf 'Usuario de Docker Hub: ' >&2
  read -r DOCKERHUB_USERNAME
fi

if [ -z "$DOCKERHUB_USERNAME" ]; then
  echo "Error: configure DOCKERHUB_USERNAME en .env.docker.production o paselo como primer argumento." >&2
  exit 1
fi

if [ -z "$IMAGE_TAG" ] || [ "$IMAGE_TAG" = "latest" ]; then
  echo "Error: configure IMAGE_TAG con una etiqueta de release fija; no se permite latest." >&2
  exit 1
fi

if [[ ! "$IMAGE_TAG" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$ ]]; then
  echo "Error: IMAGE_TAG contiene caracteres no válidos." >&2
  exit 1
fi

if [ -z "$DOCKERHUB_ACCESS_TOKEN" ]; then
  printf 'Token de acceso de Docker Hub: ' >&2
  read -rsp '' DOCKERHUB_ACCESS_TOKEN
  printf '\n' >&2
fi

if [ -z "$DOCKERHUB_ACCESS_TOKEN" ]; then
  echo "Error: no se proporciono un token de acceso." >&2
  exit 1
fi

printf '%s' "$DOCKERHUB_ACCESS_TOKEN" | docker login \
  --username "$DOCKERHUB_USERNAME" \
  --password-stdin
unset DOCKERHUB_ACCESS_TOKEN

echo "Construyendo las imagenes..."
docker compose --env-file "$BUILD_ENV_FILE" --project-name fisioclara -f "$COMPOSE_FILE" build postgres backend frontend

DATABASE_IMAGE="$DOCKERHUB_USERNAME/fisioclara-database:$IMAGE_TAG"
BACKEND_IMAGE="$DOCKERHUB_USERNAME/fisioclara-backend:$IMAGE_TAG"
FRONTEND_IMAGE="$DOCKERHUB_USERNAME/fisioclara-frontend:$IMAGE_TAG"

docker tag fisioclara-database:latest "$DATABASE_IMAGE"
docker tag fisioclara-backend:latest "$BACKEND_IMAGE"
docker tag fisioclara-frontend:latest "$FRONTEND_IMAGE"

echo "Publicando $DATABASE_IMAGE"
docker push "$DATABASE_IMAGE"

echo "Publicando $BACKEND_IMAGE"
docker push "$BACKEND_IMAGE"

echo "Publicando $FRONTEND_IMAGE"
docker push "$FRONTEND_IMAGE"

echo "Imagenes publicadas:"
echo "  $DATABASE_IMAGE"
echo "  $BACKEND_IMAGE"
echo "  $FRONTEND_IMAGE"
