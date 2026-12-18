# Informe de ejecución de pruebas

## Entorno

- Linux, Node.js 24.
- PostgreSQL 17 de QA en un contenedor local temporal; sin volumen persistente.
- Suites DB/E2E usaron esquemas aislados y datos sintéticos.
- No se accedió a producción ni a la base de desarrollo.
- `.env.development` no está presente; las pruebas se lanzaron con conexión explícita al contenedor aislado.

## Resultado de la ejecucion QA anterior

| Ejecución | Resultado |
|---|---:|
| `npm run build` | Correcto |
| `npm --prefix frontend test` | 111 aprobadas, 0 fallidas |
| `DATABASE_URL=… node --test tests/backend/*.test.js` | 73 aprobadas, 0 fallidas |
| `npm --prefix database test` | 25 aprobadas, 0 fallidas |
| `npm --prefix database run schema:check` | Correcto: esquema generado coincide con migraciones |
| `npm --prefix frontend run test:e2e` | 23 aprobadas, 0 fallidas |
| Smoke responsive | 42/42 combinaciones HTTP 200 y sin overflow horizontal |
| Escaneos Axe WCAG 2.2 A/AA | 5/5 aprobados |
| OAuth simulado: estado alterado y cancelación | Aprobado; 0 intercambios de código |
| Bundle de producción | JS 542.408 B (115.566 B gzip), CSS 120.610 B (21.358 B gzip) |
| Revisión estática de seguridad | Sin vulnerabilidades identificadas en el alcance revisado |

Las suites automatizadas frontend/backend/DB/E2E acumularon **232 pruebas aprobadas** en esa ejecucion QA. El smoke responsive añade 42 combinaciones de ruta y viewport; no se suma al total anterior porque es otra clase de comprobación.

## Revalidacion posterior del conflicto de sincronizacion (2026-12-18)

- `npm --prefix frontend test`: 113 aprobadas, 0 fallidas, incluidas las pruebas de adiciones concurrentes a servicios de pacientes y ocurrencias recurrentes.
- `npm --prefix frontend run build`: correcto.
- Suites backend y PostgreSQL: 78/78 y 28/28 aprobadas contra PostgreSQL aislado.
- `npm --prefix frontend run test:e2e`: 23/23 aprobadas contra PostgreSQL aislado despues de la correccion.
- Total de estas suites: 242 pruebas aprobadas, 0 fallidas.
- `npm --prefix database run schema:check`: correcto; el esquema sigue coincidiendo con las migraciones.
- `git diff --check`: correcto.

## Matriz responsive

| Rutas verificadas | Viewports |
|---|---|
| `/`, `/resumen`, `/agenda`, `/dinero`, `/historial`, `/admin` | 360, 390, 768, 1024, 1280, 1440 y 1920 px |

Resultado: 6 × 7 = 42 combinaciones correctas, sin desbordamiento horizontal. El smoke no inspeccionó contenido autenticado en todas las rutas. Playwright añade pruebas de interacciones y layout a 320/390/768/1024/1440 px en flujos seleccionados.

## Incidentes durante el ciclo

- La ejecución Playwright inicial sin `DATABASE_URL` no arrancó el servidor. Se repitió contra la base aislada.
- Una primera ejecución E2E detectó el botón de cerrar sesión con 40 px de alto a 320 px; se corrigió la cascada responsive y el E2E final pasó.
- Dos assertions E2E apuntaban a selectores/estructura anteriores (`.summary-period-controls` y `.period-customize-row`). Se actualizaron para comprobar el wrapper y la ubicación actuales del producto; no eran fallos del markup vigente.
- En ejecuciones completas intermedias hubo dos errores de revisión/estado que no se reprodujeron en sus pruebas aisladas ni en la ejecución final completa. Se registran como señales de posible flakiness de sincronización de tests, no como defectos de producto confirmados.
- Los escaneos Axe encontraron inicialmente contraste insuficiente (4,22:1) en el badge de comparación financiera. Se limitó el selector del subtítulo al primer bloque del encabezado y las cinco rutas/modales pasaron.
- Se añadió cobertura simulada de callback OAuth con estado alterado y cancelación del proveedor; ambos caminos evitan el intercambio del código.
- La medición de bundles es local y no representa un benchmark de red, hardware móvil ni Core Web Vitals.
- Vite mostró una advertencia de `NODE_ENV` heredada al levantar modo test; el servidor y las pruebas arrancaron correctamente. No se silenció ni se trató como fallo funcional.

## Observaciones de alcance

- No se obtuvo cobertura de líneas/branches; no hay métrica de cobertura de código disponible.
- No se realizaron pruebas de carga, Lighthouse/Core Web Vitals, lector de pantalla ni OAuth real. Axe automatizado cubrió cinco superficies y modales seleccionados.
- La recuperación de red se cubrió con fallos simulados en unitarias; no se probó una red física/inestable ni los timeouts de proveedor.
- Los 42 smoke checks validan estado HTTP y overflow, no la funcionalidad completa de cada ruta.
