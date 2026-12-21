# Informe de ejecución de QA

## Última ejecución completa
El 20 de diciembre de 2026 terminó `npm run qa:all` con todas las etapas aprobadas. Una ejecución posterior confirmó el caso de rangos personalizados 3/3 y la suite heredada completa 29/29. También pasaron backend 112/112, frontend 139/139 y base de datos 37/37.

| Etapa | Resultado |
|---|---:|
| Protección de destino PostgreSQL | Aprobada |
| Build frontend | Aprobado |
| Verificación del esquema PostgreSQL | Aprobada |
| QA unitarias | 57/57 aprobadas |
| Cobertura Node | Líneas 75.91%, ramas 68.49%, funciones 84.07% |
| Mutantes | 3/3 eliminados |
| QA integración | 7/7 aprobadas |
| QA seguridad | 2/2 aprobadas |
| Fuzz local | 3/3 pruebas aprobadas |
| QA regresión | 1/1 aprobada |
| QA E2E independiente | 12/12 aprobadas por proyecto |
| QA matriz de navegadores | 60/60 aprobadas |
| QA rendimiento | 100 solicitudes; p95 118.13 ms (límite 500 ms) |
| QA carga sostenida | 250 solicitudes; p95 41.25 ms (límite 750 ms) |
| QA carga larga | 585 solicitudes/60 segundos; p95 3.82 ms; 0 fallos |
| Visual Chromium | 2/2 snapshots aprobados |
| Backend heredado | 112/112 aprobadas |
| Frontend heredado | 139/139 aprobadas |
| Base de datos heredada | 37/37 aprobadas |
| E2E heredado | 29/29 aprobadas |

Total final: 444 pruebas automatizadas aprobadas, más las verificaciones de carga de 100 y 250 solicitudes. La suite confirma los escenarios implementados; no demuestra cobertura funcional absoluta ni un 100% de cobertura del código.

## Comandos
- Unidades: `npm run qa:unit`
- Cobertura de módulos unitarios cargados: `npm run qa:coverage`
- Validación de destino PostgreSQL: `npm run qa:guard`
- Integración: `npm run qa:integration`
- Seguridad: `npm run qa:security`
- Regresión: `npm run qa:regression`
- E2E: `npm run qa:e2e`
- Rendimiento: `npm run qa:performance`
- Suite completa: `npm run qa:all`

## Evidencias
- Rendimiento local: `tests/qa-suite/reports/performance.json`.
- Playwright QA HTML y artefactos: `tests/qa-suite/reports/playwright/` y `tests/qa-suite/reports/playwright-artifacts/`.
- Resultado E2E heredado: `frontend/test-results/playwright/.last-run.json` (`passed`, sin fallos).

## Evaluación adicional
- Build frontend: aprobado.
- Esquema PostgreSQL: aprobado.
- Entorno local por `run-development-local.sh`: API y frontend disponibles en 4175 y 4173.
- Las suites heredadas corrieron en la misma ejecución completa: backend 112/112, frontend 139/139, base de datos 37/37 y E2E 29/29.

## Cobertura
Hay un comando de cobertura unitario integrado con Node.js. Su porcentaje no se ha medido para la ampliación actual y, por su alcance, no equivaldría a cobertura funcional total del producto. No se afirma 100%.

## Ampliación de modalidades
- Se agregaron proyectos Playwright para Chromium, Firefox, WebKit y viewports móvil de Pixel 7/iPhone 13.
- El workflow ejecuta PostgreSQL 16 y 17 con matrix.
- Se agregaron pruebas de desconexión/reconexión, carga sostenida y payloads HTTP malformados.
- Resultado local final de la matriz: 50/50 aprobadas.
- Matriz ampliada final: 12 pruebas por proyecto en Chromium, Firefox, WebKit y móviles.
- Tablet Chromium: 13 pruebas ejecutables aprobadas y 2 snapshots visuales omitidos.
- Cobertura cargada por unitarias: líneas 75.91%, ramas 68.49%, funciones 84.07%.
- Fuzzing local: 3/3 aprobadas.
- Mutación smoke: 3/3 mutantes eliminados.
- Carga larga: 585 solicitudes en 60 segundos, p95 3.82 ms y cero fallos.
- Snapshots visuales: 2/2 aprobadas en Chromium escritorio.
- La matriz final usa procesos Playwright separados por navegador para evitar interferencias de WebKit/GTK.
- Chromium 10/10, Firefox 10/10, WebKit 10/10, móvil Chromium 10/10 y móvil WebKit 10/10.
- Chromium escritorio, Firefox escritorio y móvil Chromium aprobaron sus 32 pruebas ejecutables.
- Backend 112/112, frontend 139/139, base de datos 37/37 y E2E heredado 29/29 aprobaron con PostgreSQL 16 UTF-8 temporal.
