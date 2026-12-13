FROM postgres:17-alpine

COPY database/schema.sql /docker-entrypoint-initdb.d/001-fisioclara-schema.sql

HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=12 \
  CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
