# Catálogo de casos de prueba QA

| ID | Módulo | Funcionalidad | Tipo | Precondiciones | Resultado esperado | Estado |
|---|---|---|---|---|---|---|
| QA-UNIT-001 | Fechas | Rango inclusivo | Unitaria | Ninguna | Incluye ambos límites y excluye exterior | Implementado |
| QA-UNIT-002 | Fechas | Mes, año y bisiesto | Unitaria | Ninguna | Cálculos calendario exactos | Implementado |
| QA-UNIT-003 | Recurrencias | Meses cortos | Unitaria | Fecha 31 | Acota al último día | Implementado |
| QA-UNIT-004 | Recurrencias | Primera y siguiente quincenal | Unitaria | Ninguna | Usa día 1/16 y cambio de mes | Implementado |
| QA-UNIT-005 | Fórmulas | Operadores y funciones | Unitaria | Ninguna | Evalúa correctamente y rechaza reservadas | Implementado |
| QA-UNIT-006 | Estado | Estado limpio | Unitaria | Fecha determinista | Sin pacientes/movimientos y diezmo 10% | Implementado |
| QA-UNIT-007 | Métricas | Cobro pendiente | Unitaria | Cita pendiente y servicio | Pendiente 80000, ingreso real 0 | Implementado |
| QA-UNIT-008 | Períodos | Mes completo | Unitaria | Referencia febrero | Inicio 1 y fin 28/29 | Implementado |
| QA-UNIT-009 | Validación | Nombre y número | Unitaria | Ninguna | Rechaza vacío/no finito | Implementado |
| QA-UNIT-010 | Citas | Intervalos, solapamientos, servicios y series recurrentes | Unitaria | Datos deterministas | Respeta duración, límites, recurrencia y conflictos | Implementado |
| QA-UNIT-011 | Pagos | Saldos, reembolsos y límites | Unitaria | Pago original y devolución | No excede el importe reembolsable ni acepta fechas inválidas | Implementado |
| QA-UNIT-012 | Exportación financiera | CSV y libro XLSX | Unitaria | Movimientos de distintos períodos | Filtra períodos, neutraliza fórmulas e incluye estructura ZIP válida | Implementado |
| QA-UNIT-013 | Backend HTTP | Autorización, errores y lectura JSON | Unitaria | Solicitudes sintéticas | Rechaza credenciales inválidas, payloads mal formados y exceso de tamaño | Implementado |
| QA-UNIT-014 | Reglas financieras | Calendario, diezmo, proyecciones y gastos recurrentes | Unitaria | Fechas y series deterministas | Calcula límites, cadencias, valores y confianza según reglas del dominio | Implementado |
| QA-UNIT-015 | Integridad QA | Protección de base de datos | Unitaria | URL de PostgreSQL | Solo permite hosts locales y bases con nombre de entorno no productivo | Implementado |
| QA-UNIT-016 | Gastos | Evaluación segura de fórmulas | Unitaria | Expresiones deterministas | Respeta precedencia, valida variables y rechaza sintaxis o montos inseguros | Implementado |
| QA-UNIT-017 | Frontend core | Períodos y configuración | Unitaria | Configuraciones calendario, anclada y exacta | Cubre calendarios, anclas, rangos inclusivos y navegación | Implementado |
| QA-UNIT-018 | Frontend core | Almacenamiento, migraciones y sincronización | Unitaria | Estado y API simulados | Valida respaldo, fallback local, hidratación remota y resolución de conflicto | Implementado |
| QA-UNIT-019 | Finanzas | Métricas por contexto | Unitaria | Período abierto/cerrado y criterios de fecha | Distingue pago/ocurrencia, ingresos, devoluciones, saldos y diezmo | Implementado |
| QA-UNIT-020 | Frontend API | Solicitudes, autenticación y errores | Unitaria | Fetch simulado y respuestas controladas | Verifica endpoints, serialización, CSRF, IDs de pestaña, errores y redirección 401 | Implementado |
| QA-INT-001 | PostgreSQL | Escritura y revisión | Integración | Esquema temporal | Lee/escribe persistencia y revierte esquemas | Ejecutable |
| QA-INT-002 | API | Salud, métricas, fórmula y escritura de estado | Integración | Servidor local aislado | Valida payload, persiste revisión y rechaza escrituras obsoletas | Implementado |
| QA-INT-003 | PostgreSQL | Revisión concurrente | Integración | Esquema temporal | Rechaza revisión obsoleta 409 | Ejecutable |
| QA-INT-004 | PostgreSQL | Compatibilidad del snapshot | Integración | Schema SQL generado | No contiene parámetros de PostgreSQL 17 exclusivos | Ejecutable |
| QA-SEC-001 | Seguridad | Clave de acceso | Seguridad | Clave configurada | Sin clave 401 | Ejecutable |
| QA-SEC-002 | Seguridad | Cuerpo excesivo | Seguridad | Límite 1024 bytes | 413 | Ejecutable |
| QA-SEC-003 | Seguridad | Ruta inexistente | Seguridad | Servidor aislado | 404 | Ejecutable |
| QA-REG-001 | SPA | Rutas principales | Regresión | Ninguna | Resumen, agenda, dinero e historial | Ejecutable |
| QA-E2E-001 | Resumen | Carga inicial | E2E | Backend/frontend aislados | Carga Ganancia neta | Ejecutable |
| QA-E2E-002 | Navegación | Transiciones SPA | E2E | Backend/frontend aislados | Cambia rutas sin errores de página | Ejecutable |
| QA-E2E-003 | Accesibilidad | Teclado | E2E | Navegador Chromium | Primer foco identificable | Ejecutable |
| QA-E2E-004 | Integración | Estado y fórmula | E2E | Backend aislado | API conserva estado y calcula fórmula | Ejecutable |
| QA-E2E-005 | Agenda y cobros | Servicio → paciente → cita → pago | E2E | Aplicación y PostgreSQL aislados | Crea y persiste el flujo clínico y financiero desde la interfaz | Implementado |
| QA-E2E-006 | Ingresos | Fuentes e ingreso manual | E2E | Aplicación y PostgreSQL aislados | Crea, edita y alterna una fuente; registra un ingreso asociado y verifica persistencia | Implementado |
| QA-E2E-007 | Gastos | Categoría, programación y gasto pendiente | E2E | Aplicación y PostgreSQL aislados | Crea categoría personal, programa un gasto mensual y registra un gasto pendiente sin fecha de pago | Implementado |
| QA-E2E-008 | Preferencias | Tema claro/oscuro | E2E | Navegador Chromium | Alterna tema, persiste preferencia y actualiza color del navegador | Implementado |
| QA-E2E-009 | Apartados | Regla y aporte real | E2E | Aplicación y PostgreSQL aislados | Crea regla de ahorro de monto fijo y persiste un aporte asociado | Implementado |
| QA-PERF-001 | API | Salud concurrente | Rendimiento | Servidor aislado | 100 solicitudes locales y p95 < 500 ms | Ejecutable |
| QA-E2E-010 | Resiliencia | Desconexión y reconexión | E2E | Chromium, context offline | Conserva preferencias locales, navega sin red y reconecta | Implementado |
| QA-PERF-002 | API | Carga sostenida | Rendimiento | Servidor aislado | 250 solicitudes en 10 tandas sin fallos y p95 < 750 ms | Ejecutable |
| QA-MATRIX-001 | Navegadores | Chromium, Firefox y WebKit | E2E | Binarios Playwright instalados | Ejecuta los flujos críticos en cada motor | Implementado |
| QA-MATRIX-002 | Dispositivos | Escritorio y móviles | E2E | Viewports Playwright | Ejecuta layouts Pixel 7 y iPhone 13 | Implementado |
| QA-MAP-001 | Inventario | Secciones SPA y subpestañas | Unitaria | Constantes frontend | Incluye resumen, agenda, dinero, historial y todas sus subpestañas | Implementado |
| QA-MAP-002 | Inventario | Métodos, tipos y frecuencias financieras | Unitaria | Catálogos frontend | Incluye métodos de cobro, tipos y cadencias reales | Implementado |
| QA-MAP-003 | Inventario | Rutas HTTP críticas | Unitaria/estática | Archivos de rutas backend | Confirma salud, estado, métricas, respaldo, períodos, fórmulas y administración | Implementado |
| QA-PWA-001 | PWA | Manifest, iconos y Service Worker | Unitaria | Archivos de frontend compilado | Verifica nombre, modo standalone, iconos y ciclo SW | Implementado |
| QA-ADMIN-001 | Administración | Sesión, rol y rutas administrativas | Integración | Sesión simulada y stub DB | Rechaza 401/403 y cubre listado, estado, rol, eliminación e historial | Implementado |
| QA-OAUTH-REAL-001 | OAuth real | Inicio, cuentas y activación multiusuario | Interactivo | Google y cuentas autorizadas | Valida Ervin administrador y Diana usuario activo sin escribir secretos | Implementado |
| QA-PWA-002 | PWA | Manifest, cache y Service Worker en navegador | E2E | Chromium/WebKit/Firefox | Verifica registro SW, manifest y precache | Implementado |
| QA-FORMULA-UI-001 | Gastos | Calculadora aplicada desde la interfaz | E2E | Backend/frontend aislados | Calcula porcentaje y persiste el monto calculado | Implementado |
| QA-DEPLOY-001 | Despliegue real | Salud, sesión y OAuth de Google | Smoke HTTP | URL de producción/QA | Verifica PostgreSQL, sesión anónima y redirect de Google | Implementado |
| QA-COV-001 | Cobertura | Líneas, ramas y funciones cargadas | Cobertura Node | Unitarias QA | Reporta 75.91% líneas, 68.49% ramas y 84.07% funciones | Implementado |
| QA-FUZZ-001 | Seguridad | Payloads malformados y fórmulas adversas | Fuzz local | Servidor aislado | Rechaza 400/413/422 y nunca responde 500 | Implementado |
| QA-LONG-001 | Rendimiento | Carga local sostenida | Rendimiento | 60 segundos | 585 solicitudes, 0 fallos y p95 3.82 ms | Implementado |
| QA-VISUAL-001 | Visual | Resumen y dinero | Snapshot Chromium | Baselines aprobadas | Detecta diferencias mayores al 1% | Implementado |
| QA-MUT-001 | Mutación | Operadores críticos | Smoke de mutantes | Tres mutantes conocidos | Elimina 3/3 mutantes | Implementado |
| QA-TABLET-001 | Compatibilidad | iPad Mini Chromium | E2E | Viewport tablet | Ejecuta regresión, flujos, PWA y fórmula sin snapshots visuales | Implementado |
| QA-A11Y-001 | Accesibilidad | Zoom 200% y movimiento reducido | E2E | Chromium/tablet | Sin desbordamiento horizontal crítico y tema válido | Implementado |
