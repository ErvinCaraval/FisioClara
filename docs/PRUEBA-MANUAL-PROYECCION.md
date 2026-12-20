# Prueba manual de proyección financiera

## Segunda pasada: siete períodos personalizados (19 dic 2026)

Se repitió la prueba desde la interfaz, período por período, con siete rangos mensuales exactos consecutivos. Se usaron la fuente de ingreso `gjjj`, la categoría `Transporte · Trabajo` (seleccionando `Ocasional` para cada gasto aislado), la persona ficticia `DEMO-Proyección Siete`, el servicio `Terapia presencial` y la regla existente `Reserva equipo` (10 %). Cada período tuvo un cobro manual, una cita realizada y cobrada, un gasto pagado y un aporte real igual al valor propuesto por la regla.

| Período | Rango exacto | Ingreso manual | Cita cobrada | Ingreso total | Gasto pagado | Reserva calculada y aportada |
|---|---|---:|---:|---:|---:|---:|
| 1 | 11 may–10 jun 2026 | $3.000.000 | $60.000 | $3.060.000 | $450.000 | $261.000 |
| 2 | 11 jun–10 jul 2026 | $3.200.000 | $60.000 | $3.260.000 | $500.000 | $276.000 |
| 3 | 11 jul–10 ago 2026 | $3.400.000 | $60.000 | $3.460.000 | $480.000 | $298.000 |
| 4 | 11 ago–10 sep 2026 | $3.600.000 | $60.000 | $3.660.000 | $520.000 | $314.000 |
| 5 | 11 sep–10 oct 2026 | $3.800.000 | $60.000 | $3.860.000 | $550.000 | $331.000 |
| 6 | 11 oct–10 nov 2026 | $4.000.000 | $60.000 | $4.060.000 | $530.000 | $353.000 |
| 7 | 11 nov–10 dic 2026 | $4.200.000 | $60.000 | $4.260.000 | $600.000 | $366.000 |

En cada período, la ganancia antes de diezmo fue ingreso total menos gasto; el apartado de 10 % coincidió con el aporte. Los siete cierres se confirmaron desde `Dinero > Proyección`, revisando previamente el diálogo de confirmación. La aplicación avanzó automáticamente al siguiente rango cada vez.

### Resultado de la proyección

Se seleccionaron los siete períodos de entrenamiento y un horizonte de seis. La interfaz mostró el rango de referencia `11 dic 2026–10 ene 2027`, historial `11 may–10 dic 2026`, confiabilidad **Media** y error absoluto medio retrospectivo de ingresos de **$206.122 por período** (cuatro validaciones retrospectivas).

| Pronóstico | Rango mostrado | Ingreso neto central | Gastos centrales | Resultado operativo |
|---|---|---:|---:|---:|
| +1 | 11 ene–10 feb 2027 | $4.292.801 | $582.301 | $3.710.500 |
| +2 | 11 feb–10 mar 2027 | $3.994.051 | $536.781 | $3.457.270 |
| +3 | 11 mar–10 abr 2027 | $4.505.955 | $602.088 | $3.903.867 |
| +4 | 11 abr–10 may 2027 | $4.413.422 | $587.568 | $3.825.854 |
| +5 | 11 may–10 jun 2027 | $4.596.013 | $610.447 | $3.985.566 |
| +6 | 11 jun–10 jul 2027 | $4.470.071 | $592.827 | $3.877.244 |

Los seis ciclos conservaron los límites exactos del día 11 al día 10, incluido el cambio de año; no hubo desfase diario entre meses. El primer escenario central estimó además $371.050 para diezmo y $371.050 para `Reserva equipo`, dejando un excedente operativo después de esas reglas de $2.968.400. Son estimaciones, no saldos garantizados.

### Corrección descubierta durante esta pasada

- **Sección:** motor de fechas de `Dinero > Proyección`.
- **Síntoma reproducido:** al proyectar desde un rango exacto mensual `11 jun–10 jul 2026`, una fecha ancla guardada en el día 10 hacía que la coincidencia de cadencia fallara. El motor caía a repetir la duración fija de 30 días y generaba `11 jul–9 ago`, `10 ago–8 sep` y `9 sep–8 oct`, desplazando los límites.
- **Corrección:** para identificar la cadencia de un rango exacto, el motor ahora deriva el ancla desde el inicio realmente elegido (`11`) y no desde una fecha ancla persistida incompatible. Los ciclos anclados explícitos y los rangos calendario mantienen su lógica.
- **Verificación:** una regresión con rango `11 ene–10 feb 2024` y ancla obsoleta `10 ene` comprueba ciclos `11 feb–10 mar`, `11 mar–10 abr` y `11 abr–10 may`; incluye el año bisiesto y meses de duración distinta. La proyección abierta en la interfaz mostró los seis ciclos consecutivos esperados desde `11 ene 2027`.
- **Pruebas automatizadas:** `npm run test:backend` pasó (65/65); la prueba de integración API enfocada en proyecciones pasó (1/1). La suite completa de `tests/backend/api.test.js` reportó 12 pruebas aprobadas y 19 que no pudieron inicializarse porque requieren `DATABASE_URL`, ausente en este entorno; no se atribuyen al cambio de fechas.

### Contaminación de aportes y efecto del cierre

Los rangos 11 jun–10 jul hasta 11 nov–10 dic ya tenían aportes DEMO de la pasada anterior, aunque sus cierres no aparecían en Historial. Por eso `Apartados` mostraba un total separado mayor que el aporte de esta pasada y cada uno de esos seis diálogos de cierre indicó **dos aportes**: el nuevo aporte y el registro antiguo ligado al mismo rango. No se borraron esos registros previos; los importes de la tabla anterior corresponden únicamente a los aportes nuevos de esta pasada. El primer rango (11 may–10 jun) no se solapaba con la prueba anterior y mostró un solo aporte.

| Rango de esta pasada | Aporte DEMO anterior detectado |
|---|---:|
| 11 jun–10 jul 2026 | $346.000 |
| 11 jul–10 ago 2026 | $366.000 |
| 11 ago–10 sep 2026 | $384.000 |
| 11 sep–10 oct 2026 | $401.000 |
| 11 oct–10 nov 2026 | $418.500 |
| 11 nov–10 dic 2026 | $436.000 |

Como en la ejecución previa, cada cierre advirtió que eliminaría la cita realizada y que los movimientos quedarían ineditables. Se aceptó ese efecto para completar la prueba; las siete citas ya no quedan en la agenda activa. Esta prueba, por tanto, valida cobros de citas archivados en los períodos, pero no conserva las citas realizadas para consultas posteriores.

## Nueva pasada manual solicitada (19 dic 2026)

Esta ejecución se hará con la interfaz y sin modificar código, un período a la vez. Al iniciar, `Dinero > Proyección` y `Historial` no muestran períodos cerrados, a diferencia de la ejecución anterior; no se asumirá que los datos anteriores siguen en esta sesión. Se verificaron 1 fuente de ingreso activa (`gjjj`), 1 categoría (`Transporte`, frecuencia diaria), 3 personas, 2 servicios y la regla existente `Reserva equipo` (10 %) junto con diezmo (10 %). Se reutilizarán solo la fuente/categoría/reglas; no se asociarán datos ficticios a personas preexistentes.

| Período | Rango exacto | Estado de carga |
|---|---|---|
| 1 | 11 jun–10 jul 2026 | Cerrado: ingreso manual $4.100.000, cita DEMO cobrada $60.000, gasto ocasional pagado $700.000 y aporte a Reserva equipo $346.000 |
| 2 | 11 jul–10 ago 2026 | Cerrado: ingreso manual $4.250.000, cita DEMO cobrada $60.000, gasto ocasional pagado $650.000 y aporte a Reserva equipo $366.000 |
| 3 | 11 ago–10 sep 2026 | Cerrado: ingreso manual $4.400.000, cita DEMO cobrada $60.000, gasto ocasional pagado $620.000 y aporte a Reserva equipo $384.000 |
| 4 | 11 sep–10 oct 2026 | Cerrado: ingreso manual $4.550.000, cita DEMO cobrada $60.000, gasto ocasional pagado $600.000 y aporte a Reserva equipo $401.000 |
| 5 | 11 oct–10 nov 2026 | Cerrado: ingreso manual $4.700.000, cita DEMO cobrada $60.000, gasto ocasional pagado $575.000 y aporte a Reserva equipo $418.500 |
| 6 | 11 nov–10 dic 2026 | Cerrado: ingreso manual $4.850.000, cita DEMO cobrada $60.000, gasto ocasional pagado $550.000 y aporte a Reserva equipo $436.000 |

### Registro de la ejecución

- **Período 1 (11 jun–10 jul):** registrados desde la interfaz un ingreso manual de $4.100.000, una cita de `DEMO-Proyección` por $60.000 marcada como realizada y cobrada, un gasto ocasional pagado de $700.000 y un aporte real de $346.000 a la regla ya existente `Reserva equipo`. El resumen previo al cierre calculó ganancia antes del diezmo de $3.460.000, reserva del 10 % de $346.000 y saldo libre estimado de $3.114.000.
- **Período 2 (11 jul–10 ago):** registrados un ingreso manual de $4.250.000, una cita DEMO realizada y cobrada por $60.000, un gasto ocasional pagado de $650.000 y un aporte real de $366.000. El resumen calculó ganancia antes del diezmo de $3.660.000, reserva de $366.000 y saldo libre estimado de $3.294.000.
- **Período 3 (11 ago–10 sep):** registrados un ingreso manual de $4.400.000, una cita DEMO realizada y cobrada por $60.000, un gasto ocasional pagado de $620.000 y un aporte real de $384.000. El resumen calculó ganancia antes del diezmo de $3.840.000, reserva de $384.000 y saldo libre estimado de $3.456.000.
- **Período 4 (11 sep–10 oct):** registrados un ingreso manual de $4.550.000, una cita DEMO realizada y cobrada por $60.000, un gasto ocasional pagado de $600.000 y un aporte real de $401.000. El resumen calculó ganancia antes del diezmo de $4.010.000, reserva de $401.000 y saldo libre estimado de $3.609.000.
- **Período 5 (11 oct–10 nov):** registrados un ingreso manual de $4.700.000, una cita DEMO realizada y cobrada por $60.000, un gasto ocasional pagado de $575.000 y un aporte real de $418.500. El resumen calculó ganancia antes del diezmo de $4.185.000, reserva de $418.500 y saldo libre estimado de $3.766.500.
- **Período 6 (11 nov–10 dic):** registrados un ingreso manual de $4.850.000, una cita DEMO realizada y cobrada por $60.000, un gasto ocasional pagado de $550.000 y un aporte real de $436.000. El resumen calculó ganancia antes del diezmo de $4.360.000, reserva de $436.000 y saldo libre estimado de $3.924.000.
- **Cierre:** se confirmó el cierre período por período. El modal advirtió que eliminaría la cita asociada aunque estuviera realizada; quedó archivado el cobro, pero la cita no debe considerarse disponible para analizar asistencia histórica. Esta advertencia se registrará como hallazgo y se verificará el efecto en la proyección.

## Alcance y resultado

Se recorrió la aplicación desde la interfaz, sin modificar código, un período a la vez. Se preparó un escenario ficticio con seis períodos mensuales personalizados: cada período tuvo un ingreso manual, una cita de prueba realizada y cobrada, un gasto ocasional pagado y un aporte real a `Reserva equipo`. Se cerraron los seis períodos para habilitar el historial.

**La proyección se verificó visualmente después de reiniciar el backend local.** El proceso que atendía la app había arrancado antes de las correcciones y ejecutaba `node server.js` sin recarga; aunque el código de la proyección ya estaba corregido, ese proceso seguía rechazando la petición con HTTP 400 y el mensaje genérico «Los parámetros de la proyección no son válidos». Después de reiniciar el servidor con el script actualizado, la misma selección dejó de fallar.

Con seis períodos de entrenamiento y horizonte seis, la pantalla muestra el historial `11 jun–10 dic 2026`, el rango de referencia exacto `11 dic 2026–10 ene 2027` y seis pronósticos consecutivos desde `11 ene 2027` hasta `10 jul 2027`. El primer ciclo central muestra ingresos netos estimados de $4.978.238, gastos de $563.228 y resultado operativo de $4.415.010; el excedente central después de diezmo y apartados es $3.532.008. Son estimaciones del modelo, no saldos garantizados.

## Escenario ficticio ingresado

Todos los movimientos se identificaron con `DEMO` en el concepto o nota. Se usó la fuente de ingresos ya existente `gjjj` y la categoría ya existente `Transporte · Trabajo`; no se editaron esas configuraciones.

| Período exacto cerrado | Ingreso manual | Cita cobrada | Ingreso total | Gasto pagado ocasional | Aporte a reserva |
|---|---:|---:|---:|---:|---:|
| 11 jun–10 jul 2026 | 4.100.000 | 60.000 | 4.160.000 | 700.000 | 346.000 |
| 11 jul–10 ago 2026 | 4.250.000 | 60.000 | 4.310.000 | 650.000 | 366.000 |
| 11 ago–10 sep 2026 | 4.400.000 | 60.000 | 4.460.000 | 620.000 | 384.000 |
| 11 sep–10 oct 2026 | 4.550.000 | 60.000 | 4.610.000 | 600.000 | 401.000 |
| 11 oct–10 nov 2026 | 4.700.000 | 60.000 | 4.760.000 | 575.000 | 418.500 |
| 11 nov–10 dic 2026 | 4.850.000 | 60.000 | 4.910.000 | 550.000 | 436.000 |

En los seis casos la cita fue de `DEMO-Proyección`, marcada como realizada y cobrada, y se registró el aporte real del mismo importe calculado por la regla del 10 %. El rango de referencia quedó en `11 dic 2026–10 ene 2027`, modalidad **Rango exacto**. Se dejó el selector de entrenamiento en seis períodos y el horizonte en seis.

### Persistencia importante

Los seis períodos quedaron cerrados en la cuenta. Antes de confirmar cada cierre, la app indicó que los movimientos del período no se podrían editar ni eliminar después, y que eliminaría la cita asociada incluso si ya estaba realizada. Los ingresos, gastos y aportes quedaron cerrados; las seis citas ya no aparecen en la agenda tras el cierre, por lo que su información de asistencia no está disponible para esta prueba. Los movimientos de prueba están marcados como `DEMO`; el cierre no se puede deshacer desde el flujo normal de la interfaz. No se borraron ni modificaron registros preexistentes.

## Hallazgos y mejoras recomendadas

### Resuelto — Backend local desactualizado durante la prueba

- **Sección:** `Dinero > Proyección`.
- **Señal:** `Dinero > Proyección`; petición `periods=6`, `horizon=3`, `referenceStart=2026-12-11`, `referenceEnd=2027-01-10`, `referenceOption=1m`, `referenceMode=rango`, `referenceInterval=1` y `referenceAnchor=2027-01-11`.
- **Causa confirmada:** los valores de la petición son válidos. El proceso backend local arrancó a las 14:07 y el archivo del endpoint fue modificado a las 15:57; como el script de desarrollo no reinicia automáticamente ese proceso al cambiar archivos backend, la pantalla consultaba una versión antigua que rechazaba la configuración de referencia. Además, el endpoint actualizado habría encontrado cero períodos compatibles: el ancla enviada (`11 ene 2027`) señala el siguiente ciclo, mientras que los seis períodos cerrados estaban alineados con el inicio del rango (`11 dic 2026`).
- **Corrección y cobertura:** la comparación histórica para «Rango exacto» ahora deriva la cadencia del inicio del rango, sin cambiar el ancla usada para continuar la proyección. El cliente garantiza un ancla válida usando el inicio del rango como respaldo y el endpoint admite solicitudes sin ancla explícita. El script local de desarrollo reiniciará automáticamente el backend ante cambios de código en futuras ejecuciones. Una prueba de integración envía la misma petición capturada con seis períodos junio–diciembre y comprueba que devuelve `200`, usa los seis períodos y proyecta los tres ciclos a partir de `11 ene 2027`.
- **Confirmación:** el proceso anterior se reinició y el script ahora inicia el backend con `node --watch`. Tras recargar la aplicación, la proyección devolvió resultados para los seis períodos de entrenamiento y mostró los seis ciclos futuros correctos, de `11 ene–10 feb 2027` a `11 jun–10 jul 2027`.
- **Por qué:** la falla visible no era un nuevo error del cálculo; la aplicación estaba consultando un backend anterior a las correcciones. La recarga con el código actual confirma la cadencia y la respuesta renderizada.

### P1 — El formulario de gasto propone muchos cargos por defecto

- **Sección:** `Dinero > Gastos > Registrar gasto`.
- **Evidencia:** una categoría configurada como `Diario` precarga esa frecuencia y propone varias ocurrencias para el rango. El formulario muestra cantidad y total, y pide confirmación antes de registrar más de un gasto; para una sola operación se puede elegir `Ocasional`.
- **Mejora recomendada:** hacer más explícita la diferencia entre la periodicidad de una categoría y el registro de un gasto puntual, sin cambiar silenciosamente la frecuencia de categoría que se aplica a sus movimientos.
- **Por qué:** la preselección coincide con la configuración de la categoría, pero puede sorprender al registrar un gasto aislado. No se cambió ese comportamiento porque la frecuencia de categoría es una regla funcional existente y sobrescribirla por defecto alteraría los filtros y reportes.

### P1 — El error técnico no ayuda a recuperarse

- **Sección:** `Dinero > Proyección`.
- **Evidencia:** la interfaz solo informa que los parámetros no son válidos; no explica si se trata del rango, la modalidad, el historial o el horizonte.
- **Mejora:** conservar el mensaje simple para la persona usuaria, pero agregar una indicación accionable —por ejemplo, revisar rango o volver a intentar— y registrar el detalle técnico en el diagnóstico de la aplicación.
- **Por qué:** sin una pista no se distingue una selección incorrecta de un fallo de integración.

### P2 — Validación pendiente de compromisos futuros y retención de citas

- **Secciones:** `Agenda > Citas`, `Historial`, `Dinero > Gastos > Programar gasto` y `Dinero > Proyección`.
- **Evidencia:** se reutilizó la persona `DEMO-Proyección` y se creó una cita cobrada y realizada por cada período. El diálogo de cierre advirtió que elimina las citas asociadas sin importar su estado; tras cerrar, la agenda ya no conserva esas citas para el historial. No se añadieron citas futuras pendientes de cobro ni gastos programados.
- **Mejora:** no eliminar físicamente las citas realizadas al cerrar un período; conservarlas en historial/archivo y excluirlas de la agenda activa. En otra sesión de prueba, agregar una cita pendiente de cobro y un gasto recurrente o pendiente con fecha futura y verificar su ciclo proyectado.
- **Por qué:** eliminar citas completadas perjudica la trazabilidad de asistencia, mientras que esta ejecución no verifica el tratamiento de compromisos futuros.

## Configuración preexistente observada

En `Dinero > Apartados` ya existía la regla `Reserva equipo` (10 %) y el diezmo estaba configurado al 10 % mensual. No se cambiaron las reglas; se registró un aporte DEMO real en cada período, exactamente por el monto propuesto por la regla.

## Revisión de código y pruebas

- Se verificó el envío de fechas, modalidad, intervalo y ancla desde el cliente.
- Se corrigió el emparejamiento de períodos cerrados con rangos exactos mensuales cuando el ancla persistida representa el límite exclusivo del siguiente ciclo.
- El endpoint usa el inicio del rango como ancla de respaldo cuando el parámetro no está presente; el cliente también serializa un valor de respaldo.
- Las pruebas focalizadas del cliente API, del endpoint autenticado y del motor de proyecciones pasaron, incluida la petición de rango exacto que cruza de diciembre a enero.
- La ejecución manual completó y cerró seis períodos. Tras reiniciar el backend desactualizado, se verificó visualmente que la proyección usa los seis períodos y genera correctamente los seis ciclos futuros.

## Revalidación integral de la interfaz (19 dic 2026)

Se repitió la navegación de solo lectura sin crear movimientos ni cerrar períodos nuevos.

### Estado del historial de prueba

Al comenzar esta revisión, `Historial` no mostraba períodos cerrados y la proyección no tenía historial compatible. Se comprobó el registro de auditoría local: aparece `Eliminar períodos cerrados` a las 16:41, después de los cierres de las 16:38. El estado actual conserva la auditoría, pero ya no contiene períodos financieros cerrados, cobros ni gastos. Esto explica los indicadores financieros en cero y la ausencia del historial; no se atribuye a cambiar la frecuencia. No se recrearon datos porque el borrado de períodos cerrados elimina sus movimientos y no es reversible desde la interfaz.

Por este motivo, esta pasada confirma la navegación y la lógica de fechas, pero no vuelve a validar importes de movimientos ni resultados financieros sobre períodos archivados.

### Frecuencias y modalidades

Se recorrieron las siete frecuencias desde Resumen y Dinero > Proyección. Al tomar como referencia el 11 de diciembre de 2026, la vista global mostró:

| Frecuencia | Período calendario observado |
|---|---|
| Diario | 11 dic 2026 |
| Semanal | 7–13 dic 2026 (lunes a domingo) |
| Quincenal | 1–15 dic 2026 |
| Mensual | 11 dic 2026–10 ene 2027 |
| Trimestral | 1 oct–31 dic 2026 |
| Semestral | 1 jul–31 dic 2026 |
| Anual | 1 ene–31 dic 2026 |

En cada frecuencia se abrió «Personalizar período» y se cambiaron las tres modalidades sin aplicar los cambios: «Período de calendario» oculta los campos de fecha, «Ciclo desde una fecha elegida» muestra el ancla y «Rango exacto» muestra ambos límites. Los campos visibles correspondieron a la opción elegida y Cancelar descartó los cambios de prueba.

En «Rango exacto», cambiar Desde a `2024-01-31` recalculó Hasta según la duración propia de cada frecuencia. Cambiar Hasta a `2024-02-29` recalculó Desde y conservó un rango válido, incluso al cruzar meses y el día bisiesto:

| Frecuencia | Desde `2024-01-31` propone Hasta | Hasta `2024-02-29` propone Desde |
|---|---|---|
| Diario | 2024-01-31 | 2024-02-29 |
| Semanal | 2024-02-06 | 2024-02-23 |
| Quincenal | 2024-02-14 | 2024-02-15 |
| Mensual | 2024-02-28 | 2024-02-01 |
| Trimestral | 2024-04-29 | 2023-12-01 |
| Semestral | 2024-07-30 | 2023-09-01 |
| Anual | 2025-01-30 | 2023-03-01 |

Los rangos exactos no se limitan a un único mes; las fechas se calculan con la cadencia seleccionada. Al final se restauró la selección Mensual y el rango exacto `11 dic 2026–10 ene 2027`.

### Navegación de la aplicación

Se abrieron Resumen, Agenda (Citas, Personas y Servicios), y las cinco pestañas de Dinero (Ingresos, Gastos, Apartados, Análisis y Proyección), además de Historial. Las vistas cargaron sin errores visibles; Citas, ingresos, gastos, apartados y proyecciones mostraron estados vacíos coherentes con el historial eliminado. Agenda conservó cinco personas y dos servicios. No se editaron esos registros ni se mostraron nombres personales en este informe.

### Verificación automatizada

- `npm run build`: correcto.
- `npm run test:frontend`: 138/138 pruebas aprobadas.
- `npm run test:backend`: 65/65 pruebas aprobadas.
- `git diff --check`: sin errores.
- La suite API completa requiere `DATABASE_URL`, ausente en este entorno; no se presenta como validada en esta pasada.

## Repetición solicitada (19 dic 2026, 16:53)

Se repitieron la comprobación de las siete frecuencias, las tres modalidades y el recálculo de Desde/Hasta usando enero de 2024 y el 29 de febrero de 2024. Los rangos, campos visibles y resultados coincidieron con la pasada anterior; Mensual quedó restaurado en `11 dic 2026–10 ene 2027`.

También se recorrieron de nuevo Resumen, las tres secciones de Agenda, las cinco pestañas de Dinero e Historial. No aparecieron errores visibles; Historial y Proyección siguen vacíos porque los cierres de prueba ya fueron eliminados, y no se añadieron datos para esta repetición.

`npm run build`, `npm run test:frontend` (138/138) y `npm run test:backend` (65/65) volvieron a pasar. La suite API completa continúa sin poder ejecutarse en este entorno por falta de `DATABASE_URL`.

## Serie DEMO con diezmo al 10 % (19 dic 2026)

Se cargaron desde la interfaz, uno por uno, siete períodos mensuales exactos consecutivos válidos para el entrenamiento. Para cada uno se registró un ingreso manual de la fuente `gjjj` y un gasto pagado de una ocurrencia (`Transporte · Trabajo`, frecuencia `Ocasional`). No se crearon citas ni se modificó código en esta ejecución. La regla de diezmo quedó activa al 10 % mensual; `Reserva equipo` conserva su regla separada del 10 %.

| Muestra | Rango exacto | Ingresos | Gastos | Base (ingresos − gastos) | Diezmo definitivo (10 %) |
|---|---|---:|---:|---:|---:|
| 1 | 11 ene–10 feb 2027 | $3.400.000 | $480.000 | $2.920.000 | $292.000 |
| 2 | 11 feb–10 mar 2027 | $3.600.000 | $520.000 | $3.080.000 | $308.000 |
| 3 | 11 mar–10 abr 2027 | $3.800.000 | $550.000 | $3.250.000 | $325.000 |
| 4 | 11 abr–10 may 2027 | $4.000.000 | $530.000 | $3.470.000 | $347.000 |
| 5 | 11 may–10 jun 2027 | $4.200.000 | $600.000 | $3.600.000 | $360.000 |
| 6 | 11 jun–10 jul 2027 | $4.400.000 | $620.000 | $3.780.000 | $378.000 |
| 7 | 11 jul–10 ago 2027 | $4.600.000 | $640.000 | $3.960.000 | $396.000 |

En cada período, el formulario de gasto mostró exactamente una ocurrencia pagada; `Apartados` calculó el 10 % sobre la base indicada y el Historial archivó ese mismo importe como diezmo definitivo. Los siete diezmos suman **$2.406.000**, aún pendientes de entrega. Las aportaciones existentes a `Reserva equipo` son registros distintos del diezmo y no se contaron como entregas de diezmo.

### Período diagnóstico excluido

Antes de la muestra se cerró el rango 11 dic 2026–10 ene 2027 con $3.200.000 de ingreso y $500.000 de gasto. La estimación abierta mostró $270.000, pero el Historial guardó **$0**. El diagnóstico original encontró que una actualización de configuración dentro del rango descartaba el período completo, incluso si solo cambiaban fechas y se mantenían el tipo, el valor y la frecuencia.

**Corrección backend:** la conciliación ahora evalúa la configuración vigente al final del período y solo aplaza la deducción cuando cambian parámetros que afectan el cálculo. Un cambio de fechas que conserva la regla del 10 % mensual ya no excluye el período. También se evita presentar simultáneamente una deducción definitiva y otra provisional para el mismo rango. `npm run test:backend` pasa con 67 pruebas, incluidas regresiones para ambos casos.

**Verificación de datos persistidos:** en la sesión autenticada consultada tras el cambio, el Historial no tiene períodos cerrados y el estado del tenant tampoco contiene cobros ni gastos. Por eso no se ejecutó una conciliación real ni se modificó información financiera: el período diagnóstico ya no está disponible en el estado actual para comprobar que archive los $270.000 o que una segunda conciliación sea idempotente. No se encontró necesaria una migración; el esquema normalizado existente ya versiona las reglas y permite enlazar cada deducción con su configuración.

### Proyección con siete períodos

En `Dinero > Proyección` se eligieron los siete rangos 11 ene–10 ago 2027 y un horizonte de seis. Se dejó como referencia el último rango cerrado, 11 jul–10 ago 2027, para que el primer pronóstico empezara inmediatamente después. La interfaz confirmó entrenamiento mensual, **confiabilidad Media** y error absoluto medio retrospectivo de ingresos de **$159.489 por período**.

| Pronóstico central | Rango | Ingresos netos | Gastos | Diezmo 10 % | Reserva 10 % | Excedente tras ambas reglas |
|---|---|---:|---:|---:|---:|---:|
| +1 | 11 ago–10 sep 2027 | $4.627.742 | $641.635 | $398.611 | $398.611 | $3.188.885 |
| +2 | 11 sep–10 oct 2027 | $4.604.266 | $634.554 | $396.971 | $396.971 | $3.175.770 |
| +3 | 11 oct–10 nov 2027 | $4.842.242 | $664.852 | $417.739 | $417.739 | $3.341.912 |
| +4 | 11 nov–10 dic 2027 | $4.739.194 | $649.158 | $409.004 | $409.004 | $3.272.028 |
| +5 | 11 dic 2027–10 ene 2028 | $4.932.868 | $674.661 | $425.821 | $425.821 | $3.406.565 |
| +6 | 11 ene–10 feb 2028 | $4.956.074 | $677.173 | $427.890 | $427.890 | $3.423.121 |

Los rangos proyectados mantuvieron la cadencia del día 11 al día 10, incluido el cambio de año. El excedente descuenta gastos, diezmo y la regla de ahorro de forma separada; no representa efectivo acumulado ni garantía de ingresos. Todos los movimientos de esta demostración tienen fechas futuras respecto del día en que se cerraron y la interfaz advirtió que quedarían archivados pese a ser posteriores al cierre; son datos DEMO, no resultados realizados.

## Caso DEMO de diez períodos mensuales (19 dic 2026)

Se crearon y cerraron desde la interfaz, uno por uno, diez períodos consecutivos en modalidad **Rango exacto**, del 11 ago 2027 al 10 jun 2028. Cada ciclo contiene un ingreso manual de la fuente existente `gjjj`, un gasto ocasional pagado de `Transporte · Trabajo`, el diezmo definitivo configurado al 10 % y un aporte real a `Reserva equipo` (regla separada del 10 %). No se añadieron citas ni se modificaron reglas.

| Muestra | Rango | Ingresos | Gastos | Base (ingresos − gastos) | Diezmo 10 % | Reserva equipo 10 % |
|---|---|---:|---:|---:|---:|---:|
| 1 | 11 ago–10 sep 2027 | $4.000.000 | $900.000 | $3.100.000 | $310.000 | $310.000 |
| 2 | 11 sep–10 oct 2027 | $4.250.000 | $950.000 | $3.300.000 | $330.000 | $330.000 |
| 3 | 11 oct–10 nov 2027 | $4.500.000 | $1.000.000 | $3.500.000 | $350.000 | $350.000 |
| 4 | 11 nov–10 dic 2027 | $4.750.000 | $1.050.000 | $3.700.000 | $370.000 | $370.000 |
| 5 | 11 dic 2027–10 ene 2028 | $5.000.000 | $1.100.000 | $3.900.000 | $390.000 | $390.000 |
| 6 | 11 ene–10 feb 2028 | $5.250.000 | $1.150.000 | $4.100.000 | $410.000 | $410.000 |
| 7 | 11 feb–10 mar 2028 | $5.500.000 | $1.200.000 | $4.300.000 | $430.000 | $430.000 |
| 8 | 11 mar–10 abr 2028 | $5.750.000 | $1.250.000 | $4.500.000 | $450.000 | $450.000 |
| 9 | 11 abr–10 may 2028 | $6.000.000 | $1.300.000 | $4.700.000 | $470.000 | $470.000 |
| 10 | 11 may–10 jun 2028 | $6.250.000 | $1.350.000 | $4.900.000 | $490.000 | $490.000 |
| **Total** | **10 períodos** | **$51.250.000** | **$11.250.000** | **$40.000.000** | **$4.000.000** | **$4.000.000** |

El Historial confirmó 10 períodos cerrados y 20 movimientos, con esos mismos totales. El saldo después del diezmo es $36.000.000 y, después del aporte separado a Reserva equipo, $32.000.000. Los períodos son posteriores a la fecha de esta prueba; se aceptó la advertencia de cierre y los movimientos DEMO quedaron archivados y no editables desde el flujo normal.

### Proyección y corrección de la cadencia

Al seleccionar los diez períodos en `Dinero > Proyección`, el backend rechazaba la solicitud con HTTP 400 y el mensaje «Elige entre 1 y 6 períodos cerrados». La causa estaba en la comparación de rangos mensuales exactos anteriores a la referencia: JavaScript conserva el signo negativo en el resto (`%`), y el cálculo del mes siguiente producía un mes inválido para los cuatro ciclos de agosto a noviembre de 2027. Se normalizó el índice de mes al intervalo 1–12 y se añadió una regresión con los diez rangos reales.

Tras recargar la aplicación, la petición a `/api/finance/projections` respondió **200**. La pantalla mostró **10 períodos de entrenamiento**, historial del 11 ago 2027 al 10 jun 2028, referencia del 11 jun al 10 jul 2028, confiabilidad **Alta** y error absoluto medio retrospectivo de ingresos de **$331.330 por período**. El horizonte visible fue de tres ciclos:

| Pronóstico central | Rango | Ingresos netos | Gastos y compromisos | Resultado operativo | Excedente tras diezmo y apartados |
|---|---|---:|---:|---:|---:|
| +1 | 11 jul–10 ago 2028 | $6.203.742 | $1.341.602 | $4.862.140 | $3.889.712 |
| +2 | 11 ago–10 sep 2028 | $6.366.242 | $1.374.102 | $4.992.140 | $3.993.712 |
| +3 | 11 sep–10 oct 2028 | $6.263.097 | $1.350.220 | $4.912.877 | $3.930.301 |

La proyección incluye el diezmo y `Reserva equipo` por separado y continúa con rangos exactos del día 11 al día 10, atravesando el año sin desfases. El excedente es flujo operativo estimado, no efectivo acumulado ni garantía. Verificación automatizada: `npm run test:backend` pasó con **68/68** pruebas; la regresión específica confirma que los diez períodos son compatibles y se usan en el entrenamiento.

## Prueba de otras frecuencias (19 dic 2026)

Se probaron desde la interfaz tres ciclos por frecuencia, con un ingreso manual `gjjj`, un gasto ocasional pagado `Transporte · Trabajo` y un aporte real a `Reserva equipo` por cada ciclo. Las fechas son consecutivas dentro de cada frecuencia y no se superponen con la serie mensual existente ni entre las nuevas series. La semana de la aplicación comienza el lunes; las quincenas son del 1 al 15 y del 16 al último día; trimestre, semestre y año siguen el calendario natural. Todas las confirmaciones de cierre mostraron los importes esperados y advirtieron que los movimientos futuros quedarían archivados y no serían editables.

| Frecuencia | Rango | Ingresos | Gastos | Base | Diezmo registrado | Reserva equipo |
|---|---|---:|---:|---:|---:|---:|
| Semanal | 12–18 jun 2028 | $1.000.000 | $200.000 | $800.000 | $0 | $80.000 |
| Semanal | 19–25 jun 2028 | $1.100.000 | $210.000 | $890.000 | $0 | $89.000 |
| Semanal | 26 jun–2 jul 2028 | $1.200.000 | $220.000 | $980.000 | $0 | $98.000 |
| Quincenal | 16–31 jul 2028 | $1.800.000 | $350.000 | $1.450.000 | $0 | $145.000 |
| Quincenal | 1–15 ago 2028 | $1.900.000 | $360.000 | $1.540.000 | $0 | $154.000 |
| Quincenal | 16–31 ago 2028 | $2.000.000 | $370.000 | $1.630.000 | $0 | $163.000 |
| Trimestral | 1 oct–31 dic 2028 | $9.000.000 | $2.000.000 | $7.000.000 | $0 | $700.000 |
| Trimestral | 1 ene–31 mar 2029 | $10.000.000 | $2.100.000 | $7.900.000 | $0 | $790.000 |
| Trimestral | 1 abr–30 jun 2029 | $11.000.000 | $2.200.000 | $8.800.000 | $0 | $880.000 |
| Semestral | 1 jul–31 dic 2029 | $18.000.000 | $4.000.000 | $14.000.000 | $0 | $1.400.000 |
| Semestral | 1 ene–30 jun 2030 | $20.000.000 | $4.200.000 | $15.800.000 | $0 | $1.580.000 |
| Semestral | 1 jul–31 dic 2030 | $22.000.000 | $4.400.000 | $17.600.000 | $0 | $1.760.000 |
| Anual | 1 ene–31 dic 2031 | $36.000.000 | $8.000.000 | $28.000.000 | $0 | $2.800.000 |
| Anual | 1 ene–31 dic 2032 (bisiesto) | $40.000.000 | $8.500.000 | $31.500.000 | $0 | $3.150.000 |
| Anual | 1 ene–31 dic 2033 | $44.000.000 | $9.000.000 | $35.000.000 | $0 | $3.500.000 |
| **Total** | **15 períodos** | **$219.000.000** | **$46.110.000** | **$172.890.000** | **$0** | **$17.289.000** |

El Historial confirmó **25 períodos cerrados y 50 movimientos** en total, con ingresos acumulados de $270.250.000, gastos de $57.360.000 y saldo después del diezmo de $208.890.000. El diezmo pendiente continúa en $4.000.000: no aumentó con estas 15 pruebas. La configuración preexistente del diezmo se mantuvo en 10 % **Mensual**; no se cambió durante esta ejecución.

### Proyección de cada frecuencia

Para cada frecuencia se seleccionaron sus tres ciclos cerrados como entrenamiento y se confirmó que `/api/finance/projections` respondiera **200**. La interfaz mantuvo límites de calendario coherentes y generó tres pronósticos posteriores al rango de referencia. Los cinco modelos indicaron confiabilidad **Baja** con solo tres muestras y error absoluto medio retrospectivo de ingresos de $0 en estas series.

| Frecuencia | Historial usado | Referencia | Primer pronóstico central: rango | Ingresos | Gastos | Resultado operativo | Diezmo | Reserva equipo |
|---|---|---|---|---:|---:|---:|---:|---:|
| Semanal | 12 jun–2 jul 2028 | 3–9 jul 2028 | 10–16 jul 2028 | $1.210.179 | $221.018 | $989.161 | $0 | $0 |
| Quincenal | 16 jul–31 ago 2028 | 1–15 sep 2028 | 16–30 sep 2028 | $1.895.289 | $352.741 | $1.542.548 | $308.510 | $308.510 |
| Trimestral | 1 oct 2028–30 jun 2029 | 1 jul–30 sep 2029 | 1 oct–31 dic 2029 | $11.264.136 | $2.243.134 | $9.021.002 | $902.101 | $902.101 |
| Semestral | 1 jul 2029–31 dic 2030 | 1 ene–30 jun 2031 | 1 jul–31 dic 2031 | $22.275.942 | $4.435.555 | $17.840.387 | $1.784.040 | $1.784.040 |
| Anual | 1 ene 2031–31 dic 2033 | 1 ene–31 dic 2034 | 1 ene–31 dic 2035 | $44.383.281 | $9.045.822 | $35.337.459 | $3.533.744 | $3.533.744 |

### Hallazgo sobre la frecuencia del diezmo

En esa ejecución, el Historial guardó **$0 de diezmo definitivo en cada período no mensual**, porque la conciliación exigía que la frecuencia del período coincidiera con la frecuencia mensual de la regla. La proyección, en cambio, aplicaba ciclos naturales de la regla dentro del rango proyectado. Por eso ambos resultados no eran comparables. La siguiente corrección resuelve esta diferencia para cierres y pronósticos nuevos.

## Corrección del diezmo según el período financiero

Se unificó el cálculo para que el **período financiero seleccionado** defina cuándo y sobre qué rango se aplica el diezmo. La regla configurada conserva su tipo, porcentaje/monto y vigencia; su frecuencia ya no bloquea la conciliación ni la proyección cuando difiere de la frecuencia financiera seleccionada.

- **Período abierto:** el diezmo provisional y su frecuencia informada usan los límites exactos del período abierto, incluso en rangos personalizados que cruzan mes o año.
- **Período cerrado:** se registra una deducción por el rango financiero cerrado, con la frecuencia del período y sobre ingresos menos gastos pagados dentro de ese rango. La deducción queda en el período correcto del historial.
- **Proyección:** cada escenario calcula el diezmo sobre el rango proyectado completo, de modo que semana, quincena, trimestre, semestre y año coincidan con el criterio de cierre.
- **Cambios de regla:** se siguen respetando el tipo, valor, estado, fechas de vigencia y la protección ante cambios de cálculo a mitad del período. Las reglas de ahorro y otros apartados mantienen su propia frecuencia.
- **Idempotencia y datos previos:** repetir la conciliación no duplica importes. Si ya existe una deducción anterior que se solapa con un período cerrado, se conserva y no se agrega otra encima; no se reescriben ni redistribuyen deducciones históricas.

La corrección se verificó con pruebas automatizadas para las siete frecuencias (incluido el 29 de febrero, límites entre meses y el cambio de año), un período semanal abierto con regla mensual, la coincidencia entre cierre y proyección, la repetición idempotente, reglas de monto fijo y la preservación de una deducción histórica solapada. `npm run test:backend` pasó con **73/73** pruebas. Esta verificación fue automatizada; no se alteraron los períodos ni movimientos DEMO persistidos en la interfaz.
