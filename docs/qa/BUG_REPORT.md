# Registro de defectos y hallazgos

## Defectos de producto

| ID | Módulo | Severidad | Descripción y reproducción | Resultado esperado / obtenido | Causa raíz y corrección | Estado |
|---|---|---|---|---|---|---|
| QA-001 | Shell responsive | Baja | A 320 px, iniciar el shell y medir los controles del encabezado. El botón «Cerrar sesión» quedaba en 40×40 px. | Esperado: target táctil de al menos 44 px de alto. Obtenido: 40 px de alto. | La regla general `.header-badges .logout-button` tenía mayor especificidad que la regla responsive `.logout-button`. Se igualó la especificidad del selector móvil, conservando el ancho reducido intencional de 40 px. | Corregido; E2E de 320 px y suite completa aprobados |
| QA-002 | Análisis financiero | Baja | El escaneo Axe de Dinero detectó que el badge de comparación tenía contraste 4,22:1 (texto `#5d6e68` sobre `#a7f2e2`; mínimo requerido 4,5:1). | Esperado: contraste WCAG AA mínimo 4,5:1. Obtenido: 4,22:1. | `.chart-card-heading > div > span` también alcanzaba el badge y sobrescribía su color; se limitó la regla del subtítulo al primer bloque del encabezado. | Corregido; cinco escaneos Axe aprobados |
| QA-003 | Sincronización de estado | Media | Con dos pestañas sincronizando adiciones distintas a `paciente.servicioIds` o `gastosRecurrentes[].ocurrencias`, la recuperación de una revisión obsoleta rechazaba arreglos sin objetos con `id`. | Esperado: ambas adiciones se fusionan y sincronizan. Obtenido: conflicto 409 persistente en la pestaña que reintentaba. | Se añadieron claves para valores primitivos y ocurrencias por fecha, conservando el merge por `id` para los registros. | Corregido; dos pruebas de concurrencia pasan |

No se confirmaron defectos críticos o altos. El defecto medio y los dos defectos bajos identificados están corregidos; defectos de producto pendientes: **0**.

## Hallazgos de automatización (no son defectos del producto)

| ID | Hallazgo | Evidencia | Acción |
|---|---|---|---|
| QA-TEST-001 | Una assertion consultaba `.summary-period-controls`, inexistente en la plantilla actual; la navegación vive en `.summary-period-navigation`. | La etiqueta de período estaba presente bajo el wrapper vigente. | Selector E2E actualizado al contenedor semántico actual. |
| QA-TEST-002 | Una assertion esperaba `.period-customize-row` dentro de gastos aunque el control ya se presenta en `.money-period-settings`, compartido por las pestañas de Dinero. | La prueba de control único en navegación compartida ya cubría ese diseño. | Assertion actualizada para comprobar la ubicación, alineación y orden actuales en escritorio/móvil. |

## Señales no reproducidas

En ejecuciones completas intermedias, una prueba de benchmark recibió un 409 de revisión y otra no encontró inmediatamente una ocurrencia recurrente en el DOM. Ambas pruebas aisladas pasaron; la ejecución completa final también pasó (23/23). No se asigna causa de producto sin reproducción estable. Mantener vigilancia sobre la sincronización de estado durante futuras corridas.
