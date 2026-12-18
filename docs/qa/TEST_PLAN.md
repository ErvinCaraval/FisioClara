# Plan de pruebas de FisioClara

## Objetivo

Buscar regresiones funcionales, errores de integridad, fallos de sincronización, problemas de seguridad y defectos responsive en los flujos principales, sin operar sobre datos de usuario ni servicios productivos.

## Estrategia y capas

1. **Build y consistencia de esquema:** compilar frontend y comparar `database/schema.sql` con las migraciones PostgreSQL 17.
2. **Pruebas frontend:** reglas de dominio, estado, presenters/vistas, navegación, validaciones, accesibilidad automatizable y administración.
3. **Pruebas backend:** API, autenticación/autorización, validación, cálculos, períodos, recurrencias, proyecciones y adaptador serverless.
4. **Pruebas PostgreSQL:** migraciones, restricciones, aislamiento multiusuario, persistencia, integridad relacional y borrados.
5. **E2E con Playwright:** navegación y persistencia real, citas, pagos, gastos, períodos, reglas financieras, respaldo y setup de administrador.
6. **Responsive:** rutas principales en móvil, tablet y escritorio; verificar HTTP y desbordamiento horizontal. La matriz E2E añade verificaciones de layout táctil en pantallas estrechas.
7. **Accesibilidad automatizada:** Axe para Resumen, Agenda, Dinero, Historial y modales seleccionados, complementado con verificaciones unitarias de contraste/teclado.
8. **Revisión de seguridad estática y auth simulada:** autenticación, autorización, CSRF, aislamiento de tenant, escape de plantillas y callbacks OAuth simulados dentro del alcance leído.

## Aislamiento y datos

- PostgreSQL 17 local, contenedor de QA desechable, sin volumen persistente y no conectado a producción.
- Las suites que escriben en PostgreSQL crean esquemas de prueba y los eliminan al terminar.
- Los datos E2E son ficticios; `server.mjs` provisiona un esquema aleatorio y lo elimina al cerrar.
- No guardar credenciales ni datos de conexión en los informes.
- La base de datos de desarrollo configurada por el proyecto no se utilizó.
- El contenedor temporal se retira después de las pruebas.

## Matriz de riesgo

| Riesgo | Prioridad | Validación prevista |
|---|---:|---|
| Pérdida o corrupción de datos entre sincronización, backup y DB | Alta | Esquemas, restricciones, API, round trips y restauración |
| Pagos, devoluciones o cifras financieras incoherentes | Alta | Casos de pagos individuales/parciales, fórmulas, métricas y diezmo |
| Citas duplicadas o recurrencias inconsistentes | Alta | Solapamientos, duración, series y materialización idempotente |
| Acceso entre usuarios o sin sesión | Alta | Guardas, CSRF, sesión por pestaña y esquemas por tenant |
| Errores de interfaz en móvil | Media | 42 comprobaciones ruta/ancho, overflow y targets táctiles |
| Navegación, formularios y overlays inaccesibles | Media | Teclado, foco, unitarias y cinco escaneos Axe; revisión manual pendiente |
| Pérdida temporal de red y conflictos de pagos | Media | Simulación unitaria de recuperación y E2E PostgreSQL de pagos concurrentes |
| OAuth real o degradación bajo carga | Media | OAuth simulado; proveedor externo, carga y Core Web Vitals fuera de alcance |

## Tipos de escenario

- Normal: crear, consultar, modificar, borrar cuando esté permitido, persistir y navegar.
- Negativo: datos mal formados, rangos inválidos, solicitudes sin sesión, payloads inválidos y operaciones no permitidas.
- Límite: fechas/rangos, montos enteros, duración y tamaños máximos donde existe validación.
- Integridad: vínculos entre persona/cita/servicio/cobro, snapshots, gastos y período cerrado.
- Concurrencia: revisiones optimistas y pagos con revisión obsoleta cubiertos; concurrencia de citas no cubierta.
- Recuperación: restauración de backup y caída temporal simulada cubiertas; corte real de red/timeout no cubierto.

## Criterios de salida

- Build y verificación del esquema exitosos.
- Suites frontend, backend, DB y E2E terminan sin fallos en la ejecución final registrada.
- Ningún test muta la base de desarrollo ni producción.
- Hallazgos reproducibles corregidos o documentados como riesgo residual.
- Informes distinguen cobertura ejecutada, parcial y no ejecutada.

## Límites

Esta estrategia no certifica WCAG 2.2 AA, rendimiento en dispositivos reales ni preparación productiva. Se midió tamaño de bundles, no rendimiento percibido. No hay medición de cobertura de código configurada en la ejecución reportada.
