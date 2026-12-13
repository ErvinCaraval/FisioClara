#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
ENV_FILE="$ROOT/.env"
PRODUCTION_COMPOSE_FILE="$ROOT/docker/compose/compose.production.yaml"
DEVELOPMENT_COMPOSE_FILE="$ROOT/docker/compose/compose.yaml"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker no esta instalado o no esta disponible en PATH." >&2
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: falta el .env de la raiz." >&2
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

PRODUCTION_COMPOSE=(docker compose --env-file "$ENV_FILE" --profile local-https --project-name fisioclara -f "$PRODUCTION_COMPOSE_FILE")
DEVELOPMENT_COMPOSE=(docker compose --env-file "$ENV_FILE" --profile local-https --project-name fisioclara-dev -f "$DEVELOPMENT_COMPOSE_FILE")

cd "$ROOT"
echo "Validando configuraciones Compose..."
"${PRODUCTION_COMPOSE[@]}" config --quiet
"${DEVELOPMENT_COMPOSE[@]}" config --quiet

echo "Se eliminaran contenedores, redes y volumenes de datos de produccion (fisioclara) y desarrollo (fisioclara-dev)."
echo "Las imagenes y los recursos de otros proyectos no se eliminaran."
read -r -p "Escribe ELIMINAR para continuar: " CONFIRMATION

if [ "$CONFIRMATION" != "ELIMINAR" ]; then
  echo "Cancelado; no se eliminaron recursos."
  exit 0
fi

echo "Eliminando recursos de produccion..."
"${PRODUCTION_COMPOSE[@]}" down --volumes --remove-orphans

echo "Eliminando recursos de desarrollo..."
"${DEVELOPMENT_COMPOSE[@]}" down --volumes --remove-orphans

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
done

echo "Verificado: los contenedores y volumenes de produccion y desarrollo fueron eliminados."
