#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
COMPOSE_FILE="$ROOT/docker/compose/compose.yaml"
cd "$ROOT"

if [ -f "$ROOT/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$ROOT/.env"
  set +a
fi

DOCKERHUB_USERNAME=${DOCKERHUB_USERNAME:-${1:-}}
IMAGE_TAG=${IMAGE_TAG:-latest}

if [ -z "$DOCKERHUB_USERNAME" ]; then
  printf 'Usuario de Docker Hub: ' >&2
  read -r DOCKERHUB_USERNAME
fi

if [ -z "$DOCKERHUB_USERNAME" ]; then
  echo "Error: configure DOCKERHUB_USERNAME en .env o paselo como primer argumento." >&2
  exit 1
fi

printf 'Contraseña de Docker Hub: ' >&2
read -rsp '' DOCKERHUB_PASSWORD
printf '\n' >&2

if [ -z "$DOCKERHUB_PASSWORD" ]; then
  echo "Error: no se proporciono una contraseña." >&2
  exit 1
fi

printf '%s' "$DOCKERHUB_PASSWORD" | docker login \
  --username "$DOCKERHUB_USERNAME" \
  --password-stdin
unset DOCKERHUB_PASSWORD

echo "Construyendo las imagenes..."
docker compose --env-file "$ROOT/.env" --project-name fisioclara -f "$COMPOSE_FILE" build postgres backend frontend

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
