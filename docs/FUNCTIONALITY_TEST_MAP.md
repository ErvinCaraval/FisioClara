# Mapa funcional y cotejo con QA

## Alcance ejecutado por `npm run qa:all`

| Área | Funcionalidades | Cobertura QA | Estado |
|---|---|---|---|
| Navegación | Resumen, Agenda, Dinero, Historial; rutas directas; back/forward | QA suite, router unitario y E2E heredado | Cubierto |
| Resumen | KPIs, ganancias, diezmo, citas de hoy, periodos y personalización | Unitarias, vistas, métricas, E2E heredado | Cubierto |
| Agenda - Citas | Crear, editar, eliminar, estados, conflictos, recurrencias, filtros, cobros, reembolsos | Unitarias, backend, frontend y E2E heredado | Cubierto |
| Agenda - Personas | Crear, editar, buscar, activar/inactivar, eliminar, servicios asignados | Unitarias, vistas y E2E heredado | Cubierto |
| Agenda - Servicios | Crear, editar, eliminar, precio, domicilio y duración | Unitarias y E2E heredado | Cubierto |
| Ingresos | Cobro de citas, ingreso manual, editar, eliminar, origen, método y fuente | Unitarias, API, backend y E2E heredado/independiente | Cubierto |
| Gastos - Registros | Crear, editar, pagar, pendiente, ocurrencia, pago y eliminar | Unitarias, backend, vistas y E2E heredado | Cubierto |
| Gastos - Categorías | Crear, editar, clasificar, eliminar con gastos preservados | Unitarias, frontend y E2E heredado | Cubierto |
| Gastos - Recurrencia | Crear, editar, cadencias, confirmar ocurrencias y eliminar | Unitarias, backend y E2E heredado | Cubierto |
| Gastos - Fórmulas | Operadores, variables, precedencia y seguridad | Unitarias backend/frontend y pruebas de fórmula | Cubierto |
| Apartados | Diezmo, reglas porcentaje/fijas, frecuencia, base, destinos y aportes | Unitarias, base de datos y E2E independiente/heredado | Cubierto |
| Periodos | Calendario, anclado, rango exacto, navegación, bloqueos y cierre | Unitarias, frontend, backend y E2E heredado | Cubierto |
| Historial | Periodos cerrados, movimientos, filtros, exportación XLSX/CSV e impresión | Unitarias, frontend y E2E heredado | Cubierto |
| Proyecciones | Entrenamiento por periodo, horizonte, confianza y validación | Unitarias, backend y E2E heredado | Cubierto |
| Persistencia | Guardado local, sincronización remota, conflictos y revisión | Unitarias, integración, backend y E2E | Cubierto |
| Respaldos | Crear archivo, validar JSON, restaurar y reset | Frontend unitario y E2E heredado | Cubierto |
| Sincronización offline | Guardar local, mostrar offline, reintentar y reconciliar | Unitarias y E2E independiente | Cubierto |
| Seguridad HTTP | Clave, CSRF, tamaño de cuerpo, rutas y JSON malformado | QA seguridad e unitarias backend | Cubierto |
| Administración | Listar, activar, bloquear, rol y eliminar usuario; historial financiero | Integración HTTP simulada, unitarias backend/frontend/database | Cubierto localmente |
| Google OAuth | Inicio, estado, callback, sesión, cookies y tenant | Unitarias backend con mocks e integración lógica | Cubierto por simulación |
| Base de datos | Migraciones, restricciones, normalización, tenants y revisión | Pruebas de database/backend, 37 casos | Cubierto |
| Rendimiento local | Salud concurrente y carga sostenida | 100 + 250 solicitudes locales | Cubierto |
| Compatibilidad | Chromium, Firefox, WebKit, móvil y tablet automatizados | Matriz Playwright por proyecto | Cubierto |
| Accesibilidad | Reglas WCAG, teclado, superficies móviles, zoom 200% y movimiento reducido | Axe/E2E heredado y pruebas QA | Cubierto parcialmente |
| PWA | Manifest, iconos, Service Worker, activos standalone | Build PWA, HTTP y pruebas unitarias/E2E | Cubierto localmente |
| Calculadora de gastos | Fórmula, variables, teclado, vista previa y persistencia | Prueba backend y E2E Chromium | Cubierto |
| Cobertura de código | Líneas, ramas y funciones cargadas por unitarias | `npm run qa:coverage` | Medida; no total |
| Fuzzing HTTP | Payloads malformados, estructuras peligrosas y fórmulas adversas | Suite QA seguridad/fuzz | Cubierto localmente |
| Carga larga | 60 segundos sostenidos con métricas p95 y fallos | `npm run qa:performance:long` | Cubierto localmente |
| Mutación | Cambio operatorio crítico y detección por oráculos | `npm run qa:mutation` | Smoke implementado |
| Visual | Baselines de resumen y dinero en Chromium | Playwright snapshot | Cubierto en desktop Chromium |

## Funciones que requieren modalidad externa

| Función | Falta de cobertura real | Acción requerida |
|---|---|---|
| Login de Google real | La prueba automática requiere consentimiento humano | Ejecutar `npm run qa:oauth-real` con las cuentas autorizadas |
| Producción/Vercel/Neon | No ejecuta infraestructura ni secretos reales | Despliegue QA separado y credenciales de prueba |
| Safari/iPhone reales | Emulación WebKit, no Safari/iOS reales | Dispositivo físico o BrowserStack/Sauce |
| Android real | Emulación móvil Chromium, no hardware Android | Dispositivo físico o laboratorio móvil |
| Red real prolongada | Solo offline corto y reconexión local | Prueba de transporte sostenida |
| Pentesting externo | No se atacan redes externas ni producción | Auditoría autorizada por tercero |
| Instalación PWA real | Manifest, iconos y Service Worker están probados; falta instalación en dispositivo real | Validación manual en HTTPS |
| Archivos reales | No se abren CSV/XLSX/PDF en aplicaciones externas | Validación visual y de edición manual |

## Cálculo responsable

No se declara un porcentaje funcional del 100%. El porcentaje puede medirse únicamente después de asignar un número verificable de requisitos funcionales y saber qué requisitos de código se cubren por pruebas. `qa:all` muestra amplitud, no equivalencia a una cobertura funcional absoluta.
