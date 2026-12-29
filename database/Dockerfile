FROM postgres:17-alpine
#dddddddd

COPY database/schema.sql /docker-entrypoint-initdb.d/001-fisioclara-schema.sql
COPY database/docker-entrypoint-initdb.d/002-create-app-role.sh /docker-entrypoint-initdb.d/002-create-app-role.sh
COPY database/docker-entrypoint-initdb.d/003-mark-migrations-applied.sql /docker-entrypoint-initdb.d/003-mark-migrations-applied.sql

RUN chmod 0444 /docker-entrypoint-initdb.d/001-fisioclara-schema.sql \
    && chmod 0555 /docker-entrypoint-initdb.d/002-create-app-role.sh \
    && chmod 0444 /docker-entrypoint-initdb.d/003-mark-migrations-applied.sql

HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=12 \
  CMD pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"
