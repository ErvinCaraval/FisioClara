# Auditoría integral UX/UI del frontend de FisioClara

## Resumen

Se revisó el flujo de presentación del frontend y se corrigieron problemas concretos de consistencia, legibilidad y accesibilidad sin cambiar reglas financieras, contratos de API ni persistencia. El frontend está construido con JavaScript modular: controladores coordinan las acciones, presenters preparan los modelos, vistas y plantillas renderizan la interfaz, y hojas CSS separan tokens, componentes, vistas y comportamiento responsive.

La auditoría se centró en Resumen, Agenda, Dinero, Historial, formularios y componentes compartidos. Se conservaron las secciones y acciones que aportan contexto o cubren tareas distintas; no se eliminaron funciones de negocio.

## Hallazgos y resolución

| Prioridad | Hallazgo | Resolución |
|---|---|---|
| Alta | Si las métricas del servidor no están disponibles, el fallback de Resumen no definía los contadores de cobros y citas. Las tarjetas podían mostrar `undefined`. | Se agregaron valores cero explícitos para `cobrosCount`, `citasCount` y `citasRealizadasCount`, y una prueba de regresión. |
| Alta | Resumen, Agenda y las pestañas de Dinero repetían el acceso a la misma personalización del período; además, las opciones y filtros no se distribuían bien en pantallas intermedias. | Se dejó un único acceso a Personalizar período en la navegación compartida de Dinero. Resumen y Agenda conservan sus selectores y navegación; los carruseles de períodos siguen permitiendo desplazamiento horizontal y los filtros se alinean según la vista. |
| Media | Ingresos repetía el conteo de cobros junto al total y en el encabezado de la lista. | Se retiró el conteo redundante bajo el total y se conservó el encabezado de la lista, donde contextualiza los registros. |
| Media | Apartados explicaba nuevamente el saldo estimado que ya presenta Resumen. | Se simplificó la nota y se mantuvo el dato operativo: los aportes representan dinero separado o entregado. |
| Media | El análisis financiero mostraba el gráfico junto con nueve indicadores, repitiendo varios datos en la primera lectura. | Los indicadores se mantienen disponibles dentro de una divulgación nativa `<details>`, cerrada inicialmente; el usuario puede abrirla cuando necesite el detalle. |
| Media | En escritorio, la navegación de Agenda medía 720 px y la de Dinero 880 px; además, el ancho de contenido podía variar unos píxeles al aparecer la barra de desplazamiento vertical. | Se unificó el ancho máximo de ambas navegaciones y se reservó el espacio de la barra de desplazamiento para mantener las vistas alineadas al cambiar de sección. |
| Media | En móvil, Agenda y Dinero declaraban separación con `gap`, pero sus contenedores seguían en `display: block`; el espacio no se aplicaba. Las tarjetas de personas también podían ocupar todo el ancho de escritorio, a diferencia de las tarjetas de servicios. | Se activó el layout flex vertical para aplicar el ritmo de separación en móvil y se armonizó el ancho de las cuadrículas de personas y servicios. |
| Media | En Gastos, las acciones tenían anchos distintos por su contenido y Categorías usaba un estilo visual más débil que la acción secundaria vecina. | Las tres acciones ahora comparten una cuadrícula de igual ancho en escritorio; Categorías tiene el mismo estilo secundario y altura. En móvil se conserva la acción principal a todo el ancho y dos acciones secundarias equilibradas. |
| Media | El texto secundario del tema claro no alcanzaba el contraste WCAG AA y algunos controles táctiles eran menores de 44 × 44 px. | Se ajustó el token de texto secundario y se ampliaron los controles identificados. |
| Baja | Algunos grupos de pago y el filtro de frecuencia no comunicaban bien su selección a tecnologías de asistencia; el filtro usaba semántica de pestañas incompleta. | Se añadieron etiquetas de grupo y `aria-pressed` sincronizado; el filtro se expresa como grupo de botones. |

## Inventario funcional revisado

- **Resumen:** métricas del período, desglose financiero, agenda del día y navegación del período.
- **Agenda:** citas, personas y servicios; filtros y selección de recurrencia, estado y pago.
- **Dinero:** ingresos, gastos, apartados y análisis, con sus respectivos filtros y registros.
- **Historial:** períodos cerrados, movimientos y exportaciones; la vista administrativa es de solo lectura.
- **Componentes comunes:** navegación, personalización de períodos, modales, confirmaciones, mensajes, tema y controles de formulario.

Las apariciones similares entre vistas se conservaron cuando cumplen propósitos diferentes: por ejemplo, el acceso rápido a las citas de hoy en Resumen frente a la gestión completa en Agenda, y los totales financieros frente a los movimientos individuales.

## Cambios realizados

- Se completó el fallback de métricas para que Resumen siempre tenga contadores válidos.
- Se eliminó contenido financiero repetido en Ingresos y Apartados.
- Se aplicó divulgación progresiva al detalle de Análisis. Las tarjetas siguen presentes y disponibles; solo se redujo su prominencia inicial.
- Se adaptaron las reglas responsive de la grilla de indicadores al nuevo contenedor.
- Se alineó la anchura máxima de la navegación secundaria de Agenda y Dinero y se evitó que el contenido cambie de ancho al aparecer o desaparecer la barra de desplazamiento.
- Se corrigió el espaciado móvil de Agenda y Dinero para que sus separaciones declaradas se apliquen realmente; se armonizaron además las cuadrículas de servicios y personas.
- Se unificó el ritmo vertical de las secciones principales y se ajustó el espaciado móvil de Resumen e Historial.
- Se ordenaron las acciones de Gastos en una fila equilibrada y se armonizó el botón Categorías con Programar gasto sin cambiar su manejador.
- Se ordenaron los controles del período en Resumen, Agenda y todas las pestañas de Dinero. Se mantiene la selección y navegación donde los datos dependen del rango, pero la personalización aparece una sola vez en la navegación compartida de Dinero.
- En Resumen y Agenda, la navegación de fechas ahora aparece encima del selector de período, fuera de su panel y ocupando el ancho completo del contenido.
- Se reorganizó Historial con una jerarquía clara para el consolidado, las descargas y cada período; se retiró la ayuda azul redundante y los mensajes informativos restantes se presentan de forma discreta, manteniendo avisos operativos y advertencias.
- Se dio a la acción compartida de personalización un tratamiento compacto con icono, separación visual de las pestañas y ancho completo en móvil.
- Se conservó el carrusel horizontal de períodos, con flechas en pantallas amplias y desplazamiento táctil en móvil. Los filtros de citas usan dos columnas en móvil y los de gastos, cinco columnas en escritorio y tres en móvil.
- Se alinearon los cuatro filtros de estado de Agenda y los filtros de frecuencia de Gastos en cuadrículas adaptables.
- Se incrementó la versión de caché de plantillas hasta `27` para que los clientes reciban el marcado actualizado.
- Se añadieron pruebas para el fallback de Resumen y para que los indicadores detallados estén dentro del panel inicialmente cerrado.
- Se conservaron los cambios de accesibilidad y de navegación responsive ya presentes en Agenda y Dinero.

## Archivos de esta intervención

- `frontend/src/presenters/summary.js`
- `frontend/src/presenters/agenda.js`
- `frontend/src/controllers/summary.js`
- `frontend/src/controllers/agenda.js`
- `frontend/src/views/summary.js`
- `frontend/src/views/agenda.js`
- `frontend/src/views/money.js`
- `frontend/src/core/templates.js`
- `frontend/assets/css/layout.css`
- `frontend/assets/css/responsive.css`
- `frontend/assets/css/views/agenda.css`
- `frontend/templates/views/money.html`
- `frontend/templates/views/agenda.html`
- `frontend/templates/views/summary.html`
- `frontend/assets/css/views/money.css`
- `frontend/templates/views/period-carousel.html`
- `frontend/templates/views/expense-scope-carousel.html`
- `frontend/assets/css/views/summary.css`
- `frontend/assets/css/views/history.css`
- `tests/frontend/views.test.js`
- `tests/frontend/period-lock.test.js`
- `tests/frontend/e2e/app-shell.spec.js`

La compilación también genera artefactos en `frontend/dist/`.

## Validación

- `node --test tests/frontend/views.test.js`: **28 pruebas aprobadas**.
- `npm --prefix frontend test`: **97 pruebas aprobadas**.
- `npm --prefix frontend run build`: **correcto**.
- `git diff --check`: **correcto**.
- En una comprobación responsive previa de la composición de Agenda, los anchos de 320, 360, 375, 390, 430, 768, 1024, 1280, 1440 y 1920 px no presentaron desbordamiento horizontal.

La suite automatizada cubre los cambios actuales; el estado colapsado de los indicadores se comprueba en el HTML renderizado. No se realizó una inspección visual completa de todos los estados de datos y formularios.

En la sesión del navegador compartido se aplicaron temporalmente las reglas CSS nuevas de alineación y se compararon Resumen, Agenda, Dinero e Historial a 320, 360, 390, 430, 768, 1024 y 1440 px. No hubo desbordamiento horizontal y los anchos de contenido coincidieron entre las cuatro vistas. Las alturas siguen dependiendo del contenido de cada sección de forma intencional; no se fuerza espacio vacío para que todas las páginas midan lo mismo.

## Límites y siguientes pasos recomendados

- No se ejecutó Playwright/E2E porque el flujo de pruebas requiere una `DATABASE_URL` de desarrollo o pruebas. No se configuró ni se conectó una base de datos de producción.
- Conviene repetir la inspección visual de todas las rutas, formularios y estados en móvil, tablet y escritorio con un backend de pruebas disponible.
- La validación automatizada no reemplaza una prueba manual completa de teclado, lector de pantalla, zoom y estados de interacción en ambos temas.
- No se propusieron optimizaciones de rendimiento sin una medición que identificara un cuello de botella.

No se modificaron backend ni esquema de base de datos para estos ajustes de presentación: los problemas observados se resuelven en el fallback del presenter y en la composición de la interfaz, sin alterar los datos ni las reglas del servidor.
