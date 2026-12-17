# Auditoría UX/UI del frontend de FisioClara

## 1. Resumen ejecutivo

Se revisó la arquitectura visible del frontend, sus rutas, vistas, plantillas, formularios, componentes compartidos, estilos, responsive y pruebas existentes. La aplicación ya cuenta con una separación útil entre controladores, presenters, vistas, plantillas HTML y hojas CSS; también dispone de tokens de diseño, soporte de tema oscuro, estados vacíos, feedback de acciones, navegación por teclado para grupos de pestañas y gestión de foco en modales.

Se aplicaron correcciones pequeñas y medibles sin alterar cálculos, contratos API ni persistencia:

- Se aumentó el contraste del texto secundario para cumplir WCAG AA en las superficies claras habituales.
- Se ampliaron a 44 × 44 px los controles táctiles de cerrar modales y elegir días de recurrencia.
- Se añadieron estados accesibles `aria-pressed` y nombres de grupo a los selectores de pago, tanto en el marcado inicial como al cambiar la selección.
- Se corrigió el uso de `role="tablist"` en el filtro de frecuencia de gastos: era un grupo de botones sin pestañas ARIA y ahora se expresa como grupo de botones con estado presionado.

No se modificaron reglas financieras, agenda, recurrencia, autenticación, backend ni base de datos. No se eliminaron funciones ni se añadieron dependencias.

## 2. Inventario de rutas y vistas

### Aplicación principal

Las rutas de aplicación se resuelven desde el router de frontend:

| Ruta | Vista | Contenido principal |
|---|---|---|
| `/` | Alias de `/resumen` | Entrada de la aplicación |
| `/resumen` | Resumen general | Ganancia estimada/neta, desglose, indicadores del período y agenda del día |
| `/agenda` | Agenda | Citas, personas y servicios; período, filtros de estado y navegación |
| `/dinero` | Dinero | Ingresos, gastos, apartados y análisis |
| `/historial` | Historial | Períodos cerrados, resúmenes, gráficos, movimientos y exportaciones |

El shell compartido incluye autenticación con Google, estado de sincronización, cambio de tema, respaldo, cierre de sesión, navegación principal, modal y notificaciones toast.

### Consola administrativa

`/admin` incluye estados de acceso, acceso denegado y panel administrativo. El panel permite buscar y seleccionar cuentas, administrar estado y rol, eliminar cuentas y consultar su historial financiero en modo de solo lectura.

### Subvistas

- **Agenda:** Citas, Personas y Servicios.
- **Dinero:** Ingresos, Gastos, Apartados y Análisis.
- **Ingresos:** cobros por medio de pago, citas pendientes y devoluciones.
- **Gastos:** gastos por categoría/tipo/frecuencia, movimientos y programaciones recurrentes.
- **Apartados:** diezmo, reglas de ahorro y aportes.

## 3. Inventario de componentes y plantillas

### Componentes compartidos

- Shell, header, navegación principal, estado de sincronización y cambio de tema.
- Modal inferior, confirmación, manejo de foco y toast.
- Navegación temporal, carruseles de períodos y personalización del período.
- Tarjetas, botones, campos, callouts, insignias, estados vacíos y filas de movimientos.
- Presenters y vistas para Resumen, Agenda, Dinero e Historial.
- Componentes administrativos de lista, acciones y detalle.

### Plantillas de vista

`agenda.html`, `summary.html`, `money.html`, `history.html`, `period-navigation.html`, `agenda-period-navigation.html`, `period-carousel.html`, `expense-scope-carousel.html`, `period-customization.html`, `admin-user-list.html`, `admin-user-detail.html` y `admin-user-actions.html`.

### Plantillas de modal

La aplicación declara estas 18 plantillas: cita, servicios de cita, fechas de recurrencia, persona, confirmación de eliminación de persona, respaldo, confirmación genérica, registro de gasto, registro de gasto por categoría, gasto manual, gasto recurrente, gestor de categorías, editor de categoría, ingreso, devolución, apartado, aporte y servicio.

### Estilos

El CSS se organiza en `main.css` (agregador); tokens (`tokens.css`); base y layout (`base.css`, `layout.css`); componentes (`buttons.css`, `cards.css`, `controls.css`, `forms.css`, `modals.css`); vistas (`login.css`, `summary.css`, `agenda.css`, `money.css`, `history.css`); administración (`admin.css`); responsive (`responsive.css`) e impresión (`print.css`).

### Módulos frontend

- Entradas: `src/main.js`, `src/admin.js`.
- Controladores: Agenda, Dinero, Historial, Resumen y modales de citas, respaldo, categorías, gastos, ingresos, personas, apartados y servicios.
- Core: API, DOM, períodos financieros, formatos, migraciones, configuración y rangos de períodos, router, almacenamiento, store, plantillas y tema.
- Dominio: citas, fechas, presentación de gastos, exportación de historial, pagos, reportes y validaciones.
- Presenters y vistas: Agenda, Dinero, Resumen y navegación de períodos.
- UI: modal y toast.

## 4. Problemas detectados y decisiones por vista

### Resumen

- La ganancia principal y el desglose detallado conviven con indicadores de ingresos, gastos, citas y saldo pendiente. Hay datos relacionados, pero cumplen funciones distintas: resultado principal, explicación del cálculo y lectura rápida. Se conservaron.
- La agenda de hoy también aparece en Agenda; se mantiene porque Resumen sirve como acceso rápido y Agenda como gestión completa.

### Agenda

- Las vistas de citas, personas y servicios tienen propósitos distintos; no se encontró redundancia funcional que justificara suprimir alguna.
- La creación de una cita permite seleccionar servicios, horario, repetición, estado y pago. Los controles táctiles de días de recurrencia eran de 39 px y se elevaron a 44 px.
- La acción de marcar una cita como realizada y la de cobrar son distintas y se conservan separadas.

### Dinero

- Los selectores de período reaparecen entre Ingresos, Gastos y Apartados porque cada sección necesita mantener su propio contexto. No se eliminaron.
- El filtro de frecuencia de gastos estaba expuesto como `tablist`, aunque sus botones no eran `tab` ni declaraban selección ARIA. Se corrigió a un grupo con `aria-pressed`.
- El resumen y el detalle de movimientos se mantienen: uno agrega y el otro permite revisar registros individuales.

### Historial

- Los indicadores agregados y los datos por período tienen niveles de detalle distintos. Se conservan junto con PDF, Excel, consulta de movimientos y eliminación confirmada.
- La vista administrativa reutiliza la presentación histórica sin habilitar controles mutables.

### Acceso y administración

- El acceso de usuario y el de administración son flujos separados con estados de carga, error y acceso denegado.
- La consola dispone de búsqueda y selección de cuentas; sus acciones de permisos, suspensión y eliminación no se duplicaron en otras vistas.

### Formularios y modales

- Se identificaron formularios para citas/repetición, personas, servicios, cobros/devoluciones, gastos, categorías, programación recurrente, apartados/aportes y respaldos.
- Los botones de estado de pago y medio de pago no exponían su selección a tecnologías de asistencia. Se añadieron etiquetas de grupo y `aria-pressed`, sincronizado al cambiar la selección.
- Los modales ya implementan título accesible, cierre con Escape, devolución de foco y contención del foco. El botón de cierre se amplió de 40 a 44 px.

## 5. Redundancias

Se revisaron repeticiones dentro de las vistas y entre ellas. La mayoría de las coincidencias son contextuales: la cita del día en Resumen frente a la cita completa en Agenda, el total de ingresos frente a movimientos individuales, y los totales del Historial frente a sus períodos. No se eliminaron porque hacerlo quitaría contexto útil.

La navegación de períodos, el cierre y personalización del período, los modales y los estilos de componentes ya usan plantillas o estilos compartidos. No se encontró una duplicación concreta que justificara una refactorización arquitectónica de riesgo en esta intervención.

## 6. Elementos eliminados y componentes unificados

- **Funciones eliminadas:** ninguna.
- **Elementos redundantes eliminados en esta auditoría:** ninguno; las repeticiones encontradas aportan contexto diferente.
- **Componentes unificados:** ninguno nuevo. Se conservó y documentó el uso de las plantillas y estilos reutilizables existentes.
- El mensaje visible de pausa del botón de personalización ya había sido retirado por la solicitud anterior; la restricción funcional del período permanece.

## 7. Cambios implementados: antes y después

| Área | Antes | Después |
|---|---|---|
| Texto secundario en tema claro | 4.21:1 sobre el fondo de página; inferior al mínimo WCAG AA de 4.5:1 | 5.00:1 sobre fondo de página, 5.39:1 sobre tarjeta y 4.84:1 sobre superficie sutil |
| Cierre de modal | Objetivo táctil de 40 × 40 px | 44 × 44 px |
| Días de recurrencia | Opciones de 39 × 39 px | Opciones de al menos 44 × 44 px |
| Estado visual de pago | La selección dependía solo de la clase CSS | Grupo etiquetado y `aria-pressed` actualizado con la selección |
| Filtro de frecuencia de gastos | `tablist` sin elementos `tab` ni estado ARIA | Grupo etiquetado de botones con `aria-pressed` |

## 8. Mejoras de diseño, UX y arquitectura

- Se conservó el sistema visual establecido en `tokens.css`: superficies, tipografía, colores semánticos, bordes, radios, sombras y estados para temas claro y oscuro.
- El único cambio cromático fue oscurecer el texto secundario claro por una deficiencia medida de contraste, no por una preferencia estética.
- Los botones de pago ahora comunican el estado seleccionado visual y semánticamente.
- No se modificaron la jerarquía de navegación, la estructura de negocio, los cálculos, las frecuencias ni los contratos de persistencia.
- El frontend mantiene separación por rutas/controladores, presenters, vistas, plantillas y CSS; no se introdujeron dependencias.

## 9. Responsive

Se comprobó una composición representativa de Agenda con el CSS real en los anchos solicitados: **320, 360, 375, 390, 430, 768, 1024, 1280, 1440 y 1920 px**. En esa composición, `documentElement.scrollWidth` coincidió con el viewport en todos los anchos; no hubo desbordamiento horizontal.

Esta comprobación no equivale a una inspección visual completa de todas las rutas y estados. La ejecución de E2E de la aplicación quedó bloqueada por la ausencia de `DATABASE_URL`, por lo que las pantallas autenticadas y todos los formularios deben confirmarse contra el backend de pruebas configurado.

## 10. Accesibilidad

### Mejoras aplicadas

- Contraste del token de texto secundario validado contra superficies claras y oscuras de la aplicación.
- Objetivos táctiles seleccionados ampliados a 44 × 44 px.
- Estado seleccionado anunciado en los botones de pago y en el filtro de frecuencia.

### Capacidades existentes observadas

- Enlace para saltar al contenido, foco visible, labels asociados a campos, mensajes con regiones de estado/alerta, soporte de movimiento reducido, teclado para grupos de pestañas y gestión de foco en modales.

### Pendiente de comprobación completa

- Prueba manual con lector de pantalla y navegación de teclado por todos los formularios.
- Revisión final de la relación entre los grupos ARIA de pestañas y sus paneles.
- Verificación de contraste de cada combinación semántica y de estados de interacción en ambas paletas, más allá del token de texto secundario.

## 11. Rendimiento

No se detectó una corrección de rendimiento segura y medible que estuviera justificada por esta auditoría. No se añadieron dependencias, cargas diferidas ni cambios de datos sin una medición que los respaldara.

## 12. Archivos modificados

- `frontend/assets/css/tokens.css`
- `frontend/assets/css/components/modals.css`
- `frontend/templates/modals/appointments.html`
- `frontend/templates/modals/income.html`
- `frontend/templates/views/money.html`
- `frontend/src/controllers/modals/appointments.js`
- `frontend/src/controllers/modals/income.js`
- `frontend/src/core/templates.js` (versión de caché)
- `tests/frontend/accessibility.test.js`
- `tests/frontend/views.test.js`
- `AUDITORIA_COMPLETA_UX_UI_FRONTEND.md`

El build actualiza además los artefactos generados de `frontend/dist/`. No se modificaron backend ni base de datos.

## 13. Validación

- `npm --prefix frontend test`: **96 pruebas aprobadas**.
- `npm --prefix frontend run build`: **correcto**.
- `git diff --check`: **correcto**.
- Comprobación responsive representativa en los diez anchos indicados: **sin desbordamiento horizontal**.
- `npm --prefix frontend run test:e2e`: **no pudo iniciar**; el servidor de pruebas requiere `DATABASE_URL` y no se encontró configurada. No se conectó ni modificó producción.

## 14. Problemas pendientes y recomendaciones

1. Configurar una base de datos local o de pruebas y repetir E2E en todas las rutas, formularios y estados, incluidos admin, errores y acceso.
2. Ejecutar validación visual de cada vista y modal en los diez anchos, no solo en una composición representativa.
3. Completar la prueba WCAG 2.2 AA con lector de pantalla, teclado y zoom, e inspeccionar contraste en todos los estados.
4. Medir carga y renderizado de listas grandes antes de proponer optimizaciones.
5. Si se amplía la refactorización, evaluar el modelo de pestañas ARIA y el nivel de encabezados del shell en cada ruta, cuidando su compatibilidad con el router y las pruebas actuales.

## 15. Alcance y límites

La auditoría se limitó al frontend de este repositorio y a sus pruebas disponibles. Se mantuvieron intactas las funcionalidades existentes y no se sustituyeron datos reales por datos de demostración. Las comprobaciones que dependen de autenticación y base de datos quedan expresamente pendientes por la configuración ausente del entorno de pruebas.
