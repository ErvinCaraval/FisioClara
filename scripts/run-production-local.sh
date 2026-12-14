#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
ENV_FILE="$ROOT/.env.docker.development"
DATABASE_NAME=fisioclara_local_production
DATABASE_URL="postgresql:///$DATABASE_NAME?host=/var/run/postgresql"
CERT_DIR="$ROOT/backend/.local-certs"
KEY_FILE="$CERT_DIR/localhost-key.pem"
CERT_FILE="$CERT_DIR/localhost-cert.pem"
KEY_ENV=.local-certs/localhost-key.pem
CERT_ENV=.local-certs/localhost-cert.pem
BACKEND_PID=
FRONTEND_PID=

for command in node psql pg_isready openssl curl ss; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "Error: falta el comando requerido: $command." >&2
    exit 1
  fi
done

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: falta .env.docker.development; se usa su cliente Google OAuth local." >&2
  exit 1
fi

if [ ! -f "$ROOT/backend/src/server.js" ] || [ ! -f "$ROOT/frontend/node_modules/vite/bin/vite.js" ]; then
  echo "Error: faltan las dependencias locales. Instala las dependencias de backend, database y frontend." >&2
  exit 1
fi

if ! node --env-file="$ENV_FILE" -e 'if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) process.exit(1)'; then
  echo "Error: configura GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en .env.docker.development." >&2
  exit 1
fi

if ! pg_isready --host=/var/run/postgresql --port=5432 >/dev/null 2>&1; then
  echo "Error: PostgreSQL local no esta activo en el socket /var/run/postgresql." >&2
  exit 1
fi

if ! psql "$DATABASE_URL" --no-psqlrc --set=ON_ERROR_STOP=1 --tuples-only --no-align --command='SELECT 1' >/dev/null 2>&1; then
  echo "Error: no se puede abrir $DATABASE_NAME. Creala y asigna su propiedad al usuario PostgreSQL local '$(id -un)'." >&2
  exit 1
fi

for port in 4173 4175; do
  if ss -H -ltn "sport = :$port" | grep -q .; then
    echo "Error: el puerto $port ya esta ocupado. Deten el otro entorno antes de continuar." >&2
    exit 1
  fi
done

mkdir -p "$CERT_DIR"
chmod 700 "$CERT_DIR"
if [ ! -s "$KEY_FILE" ] || [ ! -s "$CERT_FILE" ]; then
  umask 077
  openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
    -keyout "$KEY_FILE" \
    -out "$CERT_FILE" \
    -subj "/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
fi
chmod 600 "$KEY_FILE"
chmod 644 "$CERT_FILE"

echo "Construyendo el frontend de produccion..."
NODE_ENV=production node "$ROOT/frontend/scripts/build.mjs"

wait_for_url() {
  local url="$1"
  local label="$2"

  for _ in $(seq 1 60); do
    if curl --insecure --silent --show-error --fail --max-time 2 "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "Error: $label no estuvo disponible: $url" >&2
  return 1
}

cleanup() {
  local status=$?
  trap - EXIT INT TERM
  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  for pid in "$BACKEND_PID" "$FRONTEND_PID"; do
    if [ -n "$pid" ]; then
      wait "$pid" 2>/dev/null || true
    fi
  done
  exit "$status"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "Iniciando FisioClara en modo produccion local, sin Docker..."
DATABASE_URL="$DATABASE_URL" \
DATABASE_MIGRATIONS_URL="$DATABASE_URL" \
PG_SCHEMA=public \
NODE_ENV=production \
HOST=127.0.0.1 \
PORT=4175 \
HTTPS_KEY_FILE="$KEY_ENV" \
HTTPS_CERT_FILE="$CERT_ENV" \
FISIOCLARA_AUTH_REQUIRED=true \
FISIOCLARA_SECURE_COOKIES=true \
GOOGLE_REDIRECT_URI=https://localhost:4173/api/auth/google/callback \
node --env-file="$ENV_FILE" "$ROOT/backend/src/server.js" &
BACKEND_PID=$!

(
  cd "$ROOT/frontend"
  NODE_ENV=production \
  DATABASE_URL="$DATABASE_URL" \
  DATABASE_MIGRATIONS_URL="$DATABASE_URL" \
  PG_SCHEMA=public \
  HOST=127.0.0.1 \
  PORT=4175 \
  HTTPS_KEY_FILE="$KEY_ENV" \
  HTTPS_CERT_FILE="$CERT_ENV" \
  GOOGLE_REDIRECT_URI=https://localhost:4173/api/auth/google/callback \
  FISIOCLARA_VITE_CACHE_DIR="/tmp/fisioclara-vite-production-$(id -u)" \
  node --env-file="$ENV_FILE" node_modules/vite/bin/vite.js preview \
    --config "$ROOT/frontend/vite.config.js" \
    --mode production \
    --host 127.0.0.1 \
    --port 4173
) &
FRONTEND_PID=$!

wait_for_url https://127.0.0.1:4175/api/health "La API"
wait_for_url https://localhost:4173/ "El frontend"
echo "Produccion local lista: https://localhost:4173"
echo "Base PostgreSQL: $DATABASE_NAME. Presiona Ctrl+C para detener."
echo "Este modo es solo para pruebas locales; no lo expongas a Internet."
wait -n "$BACKEND_PID" "$FRONTEND_PID"
