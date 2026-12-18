# Catálogo de casos de prueba

Los grupos siguientes son escenarios representativos de riesgo, no una afirmación de que cada subcaso adversarial posible se ejecutó. Resultado: **Aprobado** = evidencia automatizada pasó; **Parcial** = se ejecutó una parte; **No ejecutado** = diseñado pero fuera de la validación disponible.

| ID | Módulo / escenario | Evidencia principal | Estado |
|---|---|---|---|
| QA-01 | Usuario sin sesión: acceso privado bloqueado y vista de login visible | Backend auth, E2E shell | Aprobado |
| QA-02 | Rutas directas, recarga, atrás/adelante y alias de resumen | Router frontend, E2E shell | Aprobado |
| QA-03 | Sesión ligada a pestaña, aislamiento de tenant y permisos API | Backend auth/API, DB multiusuario | Aprobado |
| QA-04 | Alta, búsqueda, edición, borrado y validación de persona | E2E personas, pruebas de validación | Aprobado |
| QA-05 | CRUD de servicios y preservación de snapshots relacionados | E2E y DB | Aprobado |
| QA-06 | Cita con solapamiento, duración por servicio y datos inválidos | E2E agenda, unitarias y API | Aprobado |
| QA-07 | Series recurrentes, cambios individuales y preservación de otras ocurrencias | E2E agenda y pruebas de dominio | Aprobado |
| QA-08 | Pago parcial, devolución y cancelación con advertencias | E2E pagos, backend y DB | Aprobado |
| QA-09 | Gasto normal, categorías, fechas de ocurrencia/pago y borrado | E2E gastos y API | Aprobado |
| QA-10 | Programación recurrente: ocurrencia debida única, pendiente e idempotente | E2E y pruebas backend/DB | Aprobado |
| QA-11 | Ingresos, gastos pagados/pendientes, fórmula y totales financieros | E2E benchmark, backend | Aprobado |
| QA-12 | Diezmo provisional/definitivo, base histórica y aportes a apartados | E2E y backend/DB | Aprobado |
| QA-13 | Rangos calendario, anclados y exactos; persistencia y navegación | E2E y unitarias de períodos | Aprobado |
| QA-14 | Cierre de período, movimientos asignados, historial y borrado permitido | E2E, backend y DB | Aprobado |
| QA-15 | Backup válido/inválido, restauración y limpieza confirmada | E2E respaldo | Aprobado |
| QA-16 | Setup administrativo, autorización, actividad, acceso y eliminación de usuario | E2E setup, backend/DB/admin unitarias | Parcial: no se recorrió toda la consola autenticada en navegador |
| QA-17 | Solicitudes inválidas, rutas no soportadas, límites de JSON y CSRF | Backend API y pruebas frontend de contrato | Aprobado |
| QA-18 | Restricciones relacionales, migraciones y schema standalone | DB tests y `schema:check` | Aprobado |
| QA-19 | Seis rutas en siete tamaños de viewport, HTTP y overflow horizontal | Smoke navegador: 42 combinaciones | Aprobado en alcance; autenticación real fuera |
| QA-20 | Navegación por teclado, skip-link, foco inicial y controles táctiles estrechos | E2E app shell y pruebas de accesibilidad | Aprobado en verificaciones automatizadas |
| QA-21 | Contraste, semántica y foco accesible; conformidad WCAG completa | Unitarias y cinco escaneos Axe de rutas/modales | Parcial; no equivale a auditoría WCAG completa |
| QA-22 | XSS, escape de salida, autorización, sesiones y exposición de datos en revisión estática | Revisión estática acotada y pruebas existentes | Aprobado en alcance estático; no es pentest |
| QA-23 | Lector de pantalla, axe y recorrido manual completo | Cinco escaneos Axe aprobados; no hubo lector de pantalla ni revisión manual completa | Parcial |
| QA-24 | Corte de red, timeout, reconexión y repetición de operación | Unitarias simulan backend inicialmente no disponible y una caída temporal | Parcial; sin timeout/red real |
| QA-25 | Dos pagos/citas simultáneos y reintentos duplicados | E2E PostgreSQL verifica conflicto de revisión sin duplicar pagos | Parcial; concurrencia de citas no cubierta |
| QA-26 | OAuth real con proveedor, expiración y renovación de sesión | Simulaciones cubren PKCE, identidad, nonce, estado inválido y cancelación | Parcial; proveedor y sesión real no usados |
| QA-27 | Carga, Core Web Vitals y rendimiento en hardware móvil real | Tamaño local de bundles medido; sin carga, CWV ni laboratorio móvil | Parcial |
| QA-28 | Dos pestañas agregan servicios a una persona o fechas de ocurrencia distintas al mismo tiempo | Pruebas de sincronización frontend con conflicto de revisión simulado | Aprobado |

## Cobertura por grupos

- Diseñados: 28 grupos.
- Aprobados completamente dentro del alcance comprobado: 21.
- Parciales: 7.
- No ejecutados: 0 (los objetivos fuera de alcance tienen al menos una verificación parcial o simulada).
- Fallidos en la última ejecución completa: 0.

Los casos de administración, accesibilidad y seguridad son deliberadamente acotados; no se deben interpretar como prueba completa de todos sus subflujos.
