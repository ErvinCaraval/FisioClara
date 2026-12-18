# Inventario de testing de FisioClara

## Alcance

Inventario de rutas, dominios funcionales, datos y flujos localizados en el frontend, el backend y PostgreSQL. «Cubierto» significa que existe al menos una prueba automatizada o comprobación de ejecución relacionada; no implica cobertura exhaustiva de todas las variantes.

## Rutas y superficies

| Superficie | Funcionalidad inventariada | Evidencia/cobertura |
|---|---|---|
| `/` | Acceso, estado de autenticación, inicio de sesión Google y shell de la aplicación | E2E cubre la pantalla sin sesión y los límites de sesión por pestaña; OAuth simulado cubre PKCE, nonce, estado inválido y cancelación |
| `/resumen` | Resumen financiero, métricas, agenda de hoy, períodos y personalización | E2E, pruebas de vistas/modelos y pruebas de finanzas |
| `/agenda` | Navegación diaria/semanal/mensual, citas y series, personas, servicios, cambios de estado | E2E y pruebas de dominio/API |
| `/dinero` | Ingresos, pagos, reembolsos, gastos, gastos recurrentes, apartados, diezmo, análisis y proyecciones | E2E, pruebas frontend/backend y pruebas PostgreSQL |
| `/historial` | Períodos cerrados, movimientos asignados, exportación y eliminación permitida | Pruebas frontend/backend/DB; cobertura visual E2E parcial |
| `/admin` | Acceso administrativo, cuentas, permisos/estados, actividad e historial financiero de lectura | Pruebas unitarias/API/DB y setup E2E; flujo administrativo completo en navegador parcial |

El smoke responsive verificó las seis superficies anteriores en siete anchos. Para las rutas protegidas se verificó la respuesta/ruta, no una sesión productiva ni contenido real de cuentas.

## Dominios y relaciones de datos

| Dominio | Entidades y relaciones relevantes | Estado |
|---|---|---|
| Identidad y aislamiento | Usuarios Google, sesiones ligadas a pestaña, estado/tenant PostgreSQL, rol administrativo | Revisado; pruebas de aislamiento y autorización ejecutadas |
| Personas y servicios | Pacientes/personas, catálogo de servicios, servicios asignados a personas y citas | CRUD, validación, snapshots y búsqueda cubiertos |
| Agenda | Citas, duración según servicios, estados, series y ocurrencias | Reglas de solapamiento, creación y edición de series cubiertas; extremos temporales no exhaustivos |
| Ingresos | Cobros, citas relacionadas, asignaciones, pagos parciales y devoluciones | Flujos principales y consistencia financiera cubiertos |
| Gastos | Categorías, tipo, frecuencia, ocurrencia, fecha de pago y estado pendiente/pagado | CRUD, filtros, fechas contables y validación cubiertos |
| Gastos recurrentes | Programación, intervalo/fechas, ocurrencias materializadas, omisiones | Materialización idempotente y flujo E2E de programación cubiertos |
| Apartados y diezmo | Reglas, contribuciones, deducciones, base histórica y períodos | Cálculos, persistencia y conciliación cubiertos |
| Períodos financieros | Rangos configurables, cierres, movimientos vinculados, historial y borrado | Personalización, bloqueo, cierre y eliminación con integridad cubiertos |
| Respaldo | Exportación, validación y restauración/reset | Casos válidos e inválidos cubiertos en E2E |
| Cálculos y reportes | Métricas, fórmulas de gastos, CSV/hojas de cálculo e indicadores | Fórmulas, métricas y exportaciones cubiertas parcialmente |

## Elementos transversales

- Formularios de cita, paciente/persona, servicio, ingreso, devolución, gasto, categoría, programación recurrente, apartado y configuración de período.
- Modales de creación/edición, confirmación y respaldo; teclado, foco y scroll se cubren parcialmente con pruebas automatizadas.
- Navegación SPA, enlaces directos, historial del navegador, tema, notificaciones, sincronización y persistencia local/remota.
- Validación de solicitudes, límites de cuerpo, CSRF, autorización, tenant, revisiones concurrentes y restricciones PostgreSQL.
- Resolución de revisiones obsoletas con escrituras concurrentes de pagos, IDs de servicios de pacientes y ocurrencias recurrentes.
- Estados vacíos, pendientes, fallos de métricas, errores de API, recuperación de respaldo y caída temporal simulada de conexión.
- Cinco escaneos Axe automatizados cubren Resumen, Agenda, Dinero, Historial y modales seleccionados.
- E2E de PostgreSQL cubre el rechazo de una escritura de pago con revisión obsoleta sin duplicar el pago.

## Exclusiones conocidas

No se ejecutaron contra servicios externos o producción: OAuth real, pruebas de carga, lectores de pantalla, pérdida/restauración de red real, fuzzing amplio ni exploración manual de cada combinación de formularios. El tamaño local de bundles se midió, pero no sustituye pruebas de rendimiento en móvil. Las pruebas de navegador usan datos de prueba y una base PostgreSQL desechable.
