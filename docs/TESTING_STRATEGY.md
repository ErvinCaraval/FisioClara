# Estrategia de pruebas

## Alcance
La suite QA independiente vive en `tests/qa-suite/` y convive con las pruebas heredadas dentro de `tests/`. Valida unidades de calendario y finanzas, persistencia PostgreSQL aislada, endpoints HTTP, seguridad local, navegación SPA, regresión crítica y carga local.

El comando `npm run qa:all` consolida build, esquema PostgreSQL, pruebas QA nuevas, pruebas backend, frontend, base de datos y E2E heredadas o independientes.

## Arquitectura
- `tests/qa-suite/unit/`: reglas puras de fechas, recurrencias, fórmulas y métricas.
- `tests/qa-suite/integration/`: PostgreSQL real en esquemas temporales y servidor HTTP real.
- `tests/qa-suite/security/`: autorización, límites de cuerpo y rutas desconocidas.
- `tests/qa-suite/regression/`: rutas y navegación críticas.
- `tests/qa-suite/e2e/`: Playwright sobre backend y frontend reales.
- `tests/qa-suite/performance/`: prueba de carga concurrente local.
- `tests/qa-suite/reports/`: reportes y artefactos generados.

## Aislamiento
Los casos usan esquemas aleatorios con `dropSchemaOnClose: true`. Nunca ejecutan migraciones ni modificaciones destructivas en `public` ni en la base de producción. La suite requiere una URL local, preferiblemente `postgresql:///fisioclara_local_development?host=/var/run/postgresql`.

## Herramientas
Node `node:test`, PostgreSQL/`pg`, Playwright y Chromium. No se agregan frameworks redundantes ni mocks para reemplazar integración real.

## Cobertura
La cobertura se mide inicialmente en los casos críticos ejecutados por Node. Se priorizan cálculos, persistencia, autenticación de acceso, rutas y cierre de períodos. La cobertura automática de líneas no se reporta como porcentaje hasta que exista un runner instrumentado reproducible en CI.
