# FisioClara

FisioClara es una PWA para gestión de agenda y operaciones financieras de fisioterapia independiente.

## Componentes

- `frontend/`: PWA, vistas, controladores y presentación.
- `backend/`: API HTTP, OAuth Google, sesiones y reglas financieras.
- `database/`: PostgreSQL, migraciones y adaptador de datos.
- `docker/compose/`: despliegue local y producción.
- `docs/`: arquitectura, API y progreso técnico.
- `db/`: documentación y fuente verificable del esquema.

## Inicio rápido

1. Copia `.env.example` a `.env.development` y configura valores locales. Para producción, copia la plantilla a `.env.production` y configura credenciales distintas.
2. Ejecuta `./scripts/run-development.sh`.
3. Abre el puerto configurado por `FRONTEND_PORT`, por defecto `8080`.

No uses el entorno de producción con credenciales de demostración ni valores vacíos.

## Pruebas

```sh
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix backend test
npm --prefix database test
npm --prefix frontend run test:e2e
```

Las pruebas de backend y base de datos requieren PostgreSQL de pruebas desechable. Nunca apuntes esas suites a producción.

## Esquema

Las migraciones son la fuente de verdad para una base existente:

```sh
npm --prefix database run schema:generate
npm --prefix database run schema:check
```

Consulta [db/README.md](db/README.md) antes de crear o aplicar una migración.

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md)
- [API](docs/API.md)
- [Código propio](docs/CODIGO.md)
- [Migraciones](docs/MIGRACIONES.md)
- [Docker](docs/DOCKER.md)
- [Progreso](docs/PROGRESO.md)
