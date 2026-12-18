# Informe de regresión

## Cambios realizados durante QA

- Se aumentó a 44 px la altura efectiva del botón móvil de cerrar sesión, corrigiendo la cascada de especificidad en `responsive.css`.
- Se restringió el selector del subtítulo del gráfico financiero al primer bloque del encabezado para preservar el contraste AA del badge.
- Se ajustaron tres assertions E2E a la estructura de UI vigente: selector de navegación del resumen y ubicación compartida de personalización de períodos.
- Se añadieron regresiones para indisponibilidad de red, pagos concurrentes con revisión obsoleta y callback OAuth simulado con estado inválido/cancelación.
- No se modificaron reglas de negocio, contratos API ni persistencia para corregir los hallazgos visuales.

## Pruebas posteriores a la corrección

| Suite | Resultado |
|---|---:|
| E2E final completo | 23/23 aprobadas |
| Caso shell móvil (incluye viewport 320 px y targets táctiles) | Aprobado dentro de la suite completa |
| Caso de períodos en resumen/finanzas | Aprobado dentro de la suite completa |
| Escaneos Axe automatizados WCAG 2.2 A/AA | 5/5 aprobados |
| OAuth simulado, red y concurrencia de pagos | Aprobados |
| Frontend | 111/111 aprobadas |
| Backend | 73/73 aprobadas |
| PostgreSQL | 25/25 aprobadas |
| Build | Correcto |
| Verificación de esquema | Correcta |
| Responsive smoke | 42/42 combinaciones aprobadas |

## Regresión de flujos relacionados

- Navegación, períodos, tema, modales y layout móvil: aprobado.
- Citas, series, pagos y devoluciones: aprobado.
- CRUD y recurrencia de gastos: aprobado.
- Apartados, diezmo y benchmark de finanzas: aprobado.
- Backup/restore: aprobado.
- Persistencia, relaciones, auth y restricciones DB: aprobado.
- Contraste del badge en Análisis financiero: corregido; todos los escaneos Axe pasan.

La prueba E2E de pagos verifica que la escritura con revisión obsoleta no duplique el pago; la concurrencia de citas no está cubierta. Los casos de red y OAuth son simulados; no reemplazan verificaciones reales de conectividad ni del proveedor externo. Las dos fallas intermitentes observadas antes de la ejecución final se resolvieron al repetir las pruebas aisladas y la suite completa; se conservan como riesgo de flakiness en el informe de ejecución.

## Corrección posterior a la revisión del conjunto

- Se corrigió la fusión de cambios concurrentes en `paciente.servicioIds` (valores primitivos) y `gastosRecurrentes[].ocurrencias` (clave `fecha`), que antes terminaban en conflicto aunque fueran adiciones distintas.
- Se añadieron dos pruebas frontend que crean dos almacenes, simulan una revisión obsoleta y verifican que ambas adiciones lleguen al estado remoto y que ambos almacenes queden sincronizados.
- Revalidación posterior al fix: frontend 113/113, backend 78/78, PostgreSQL 28/28 y E2E 23/23 aprobados; build, `schema:check` y `git diff --check` correctos.
