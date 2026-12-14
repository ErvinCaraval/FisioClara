#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
DEVELOPMENT_ENV_FILE="$ROOT/.env.docker.development"
PRODUCTION_ENV_FILE="$ROOT/.env.docker.production"
PRODUCTION_COMPOSE_FILE="$ROOT/docker/compose/compose.production.yaml"
DEVELOPMENT_COMPOSE_FILE="$ROOT/docker/compose/compose.yaml"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker no esta instalado o no esta disponible en PATH." >&2
  exit 1
fi

if [ ! -f "$DEVELOPMENT_ENV_FILE" ] || [ ! -f "$PRODUCTION_ENV_FILE" ]; then
  echo "Error: se requieren .env.docker.development y .env.docker.production en la raiz." >&2
  exit 1
fi

if [ ! -f "$PRODUCTION_COMPOSE_FILE" ] || [ ! -f "$DEVELOPMENT_COMPOSE_FILE" ]; then
  echo "Error: no se encontraron los archivos Compose de produccion y desarrollo." >&2
  exit 1
fi

if [ ! -t 0 ]; then
  echo "Error: ejecuta este script desde una terminal interactiva para confirmar el borrado." >&2
  exit 1
fi

PRODUCTION_COMPOSE=(docker compose --env-file "$PRODUCTION_ENV_FILE" --profile local-https --project-name fisioclara -f "$PRODUCTION_COMPOSE_FILE")
DEVELOPMENT_COMPOSE=(docker compose --env-file "$DEVELOPMENT_ENV_FILE" --profile local-https --project-name fisioclara-dev -f "$DEVELOPMENT_COMPOSE_FILE")

run_production_compose() {
  DOCKERHUB_USERNAME=cleanup IMAGE_TAG=cleanup POSTGRES_PASSWORD=cleanup POSTGRES_APP_PASSWORD=cleanup \
    "${PRODUCTION_COMPOSE[@]}" "$@"
}

is_project_image_ref() {
  local image_ref="$1"
  local repository="${image_ref%:*}"

  case "$repository" in
    fisioclara-*|*/fisioclara-*) return 0 ;;
    *) return 1 ;;
  esac
}

cd "$ROOT"
echo "Validando configuraciones Compose para limpieza..."
run_production_compose config --quiet
"${DEVELOPMENT_COMPOSE[@]}" config --quiet

echo "Se eliminaran contenedores, redes, volumenes y todas las imagenes locales de FisioClara de produccion y desarrollo."
echo "Se conservaran las imagenes base genericas, la cache compartida y los recursos de otros proyectos."
read -r -p "Escribe ELIMINAR para continuar: " CONFIRMATION

if [ "$CONFIRMATION" != "ELIMINAR" ]; then
  echo "Cancelado; no se eliminaron recursos."
  exit 0
fi

echo "Eliminando recursos de produccion..."
run_production_compose down --volumes --remove-orphans

echo "Eliminando recursos de desarrollo..."
"${DEVELOPMENT_COMPOSE[@]}" down --volumes --remove-orphans

echo "Eliminando imagenes locales de FisioClara..."
while IFS= read -r IMAGE_REF; do
  if is_project_image_ref "$IMAGE_REF"; then
    echo "Eliminando imagen $IMAGE_REF..."
    docker image rm "$IMAGE_REF"
  fi
done < <(docker image ls --all --format '{{.Repository}}:{{.Tag}}')

for PROJECT in fisioclara fisioclara-dev; do
  REMAINING_CONTAINERS=$(docker ps -aq --filter "label=com.docker.compose.project=$PROJECT")
  if [ -n "$REMAINING_CONTAINERS" ]; then
    echo "Error: aun quedan contenedores del proyecto $PROJECT." >&2
    exit 1
  fi

  REMAINING_VOLUMES=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT")
  if [ -n "$REMAINING_VOLUMES" ]; then
    echo "Error: aun quedan volumenes del proyecto $PROJECT." >&2
    exit 1
  fi

  REMAINING_NETWORKS=$(docker network ls -q --filter "label=com.docker.compose.project=$PROJECT")
  if [ -n "$REMAINING_NETWORKS" ]; then
    echo "Error: aun quedan redes del proyecto $PROJECT." >&2
    exit 1
  fi
done

REMAINING_IMAGES=$(docker image ls --all --format '{{.Repository}}:{{.Tag}}' | while IFS= read -r IMAGE_REF; do
  if is_project_image_ref "$IMAGE_REF"; then
    printf '%s\n' "$IMAGE_REF"
  fi
done)
if [ -n "$REMAINING_IMAGES" ]; then
  echo "Error: aun quedan imagenes locales de FisioClara:" >&2
  printf '%s\n' "$REMAINING_IMAGES" >&2
  exit 1
fi

echo "Verificado: los contenedores, redes, volumenes e imagenes locales de FisioClara fueron eliminados."
