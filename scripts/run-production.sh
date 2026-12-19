#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
ENV_FILE="$ROOT/.env.docker.production"
COMPOSE_FILE="$ROOT/docker/compose/compose.production.yaml"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker no esta instalado o no esta disponible en PATH." >&2
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: falta .env.docker.production en la raiz. Configure sus valores de produccion; consulte docs/DOCKER.md." >&2
  exit 1
fi

if [ ! -f "$COMPOSE_FILE" ]; then
  echo "Error: no se encontro docker/compose/compose.production.yaml." >&2
  exit 1
fi

read_env_value() {
  local key="$1"
  local default_value="$2"
  local value

  value=$(awk -F= -v key="$key" '$1 == key { sub(/^[^=]*=/, ""); result = $0 } END { print result }' "$ENV_FILE")
  value=${value%$'\r'}
  value=${value#\"}
  value=${value%\"}
  value=${value#\'}
  value=${value%\'}
  value=${value%%#*}
  value=$(printf '%s' "$value" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')
  printf '%s' "${value:-$default_value}"
}

cd "$ROOT"
LOCAL_HTTPS_PROXY_UID=$(id -u)
LOCAL_HTTPS_PROXY_GID=$(id -g)
export LOCAL_HTTPS_PROXY_UID LOCAL_HTTPS_PROXY_GID
COMPOSE_OPTIONS=()
LOCAL_HTTPS_ENABLED=false
IMAGE_TAG=$(read_env_value IMAGE_TAG "")
if [ -z "$IMAGE_TAG" ] || [ "$IMAGE_TAG" = "latest" ]; then
  echo "Error: configure IMAGE_TAG con una etiqueta de release fija; no se permite latest." >&2
  exit 1
fi
if [[ ! "$IMAGE_TAG" =~ ^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$ ]]; then
  echo "Error: IMAGE_TAG contiene caracteres no válidos." >&2
  exit 1
fi
if grep -Fqx 'GOOGLE_REDIRECT_URI=https://localhost:4173/api/auth/google/callback' "$ENV_FILE"; then
  if ! command -v openssl >/dev/null 2>&1; then
    echo "Error: OpenSSL es necesario para crear el certificado HTTPS local." >&2
    exit 1
  fi

  CERT_DIR="$ROOT/backend/.local-certs"
  mkdir -p "$CERT_DIR"
  chmod 700 "$CERT_DIR"
  if [ ! -s "$CERT_DIR/localhost-cert.pem" ] || [ ! -s "$CERT_DIR/localhost-key.pem" ]; then
    umask 077
    openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
      -keyout "$CERT_DIR/localhost-key.pem" \
      -out "$CERT_DIR/localhost-cert.pem" \
      -subj "/CN=localhost" \
      -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
  fi
  chmod 644 "$CERT_DIR/localhost-cert.pem"
  chmod 600 "$CERT_DIR/localhost-key.pem"
  COMPOSE_OPTIONS+=(--profile local-https)
  LOCAL_HTTPS_ENABLED=true
fi

COMPOSE=(docker compose --env-file "$ENV_FILE" --project-name fisioclara -f "$COMPOSE_FILE" "${COMPOSE_OPTIONS[@]}")

echo "Validando configuracion de produccion..."
"${COMPOSE[@]}" config --quiet

if [ "$LOCAL_HTTPS_ENABLED" = true ]; then
  APP_URL="https://localhost:$(read_env_value LOCAL_HTTPS_PORT 4173)"
else
  GOOGLE_REDIRECT_URI=$(read_env_value GOOGLE_REDIRECT_URI "")
  if [[ "$GOOGLE_REDIRECT_URI" =~ ^https?://[^/]+ ]]; then
    APP_URL=$(printf '%s' "$GOOGLE_REDIRECT_URI" | sed -E 's#^(https?://[^/]+).*#\1#')
  else
    APP_URL="http://localhost:$(read_env_value FRONTEND_PORT 8080)"
  fi
fi

"${COMPOSE[@]}" up --pull always --detach --wait --wait-timeout 120

echo "Produccion iniciada en segundo plano."
echo "Enlace para ingresar desde el frontend: $APP_URL"
echo "Estado de los servicios:"
"${COMPOSE[@]}" ps
