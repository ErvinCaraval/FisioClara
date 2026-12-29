# Resumen consolidado de la documentación de FisioClara

Este archivo consolida la información principal contenida en la documentación anterior del proyecto. Es un resumen operativo: describe arquitectura, funcionamiento, seguridad, despliegue, pruebas, diseño, auditorías y limitaciones conocidas sin reproducir los documentos originales.



## 1. Producto y propósito

FisioClara es una PWA para una consulta de fisioterapia independiente. Permite administrar pacientes, servicios, citas, cobros e ingresos, gastos, ahorro o dinero reservado, diezmo, períodos financieros cerrados, historial y reportes.

La aplicación está orientada a usuarios individuales y también incluye una consola administrativa para cuentas autorizadas. Sus módulos principales son:

- Resumen: panorama financiero del período y citas del día.
- Agenda: citas, pacientes y servicios.
- Dinero: ingresos, gastos, apartados, análisis y proyección.
- Historial: períodos cerrados y movimientos.
- Administración: usuarios, permisos y consultas de administración.
- Ayuda: centro de ayuda, FAQ, checklist y recorridos guiados.

## 2. Arquitectura técnica

```text
Navegador/PWA
  -> Frontend (Nginx/Vite)
  -> API Node.js
  -> PostgreSQL
```

### Frontend

- JavaScript modular.
- Renderizado con plantillas, presenters, controladores y vistas.
- PWA con caché y service worker.
- CSS organizado por tokens, base, layout, componentes y vistas.
- Rutas principales: resumen, agenda, dinero e historial.
- El estado local se sincroniza con el backend y mantiene una copia en el navegador.

### Backend

- Node.js con módulos ES.
- API HTTP bajo `/api`.
- OAuth Google, sesiones, autorización y protección CSRF.
- Validación de estado y estructuras financieras.
- Cálculos de métricas, fórmulas de gastos y proyecciones.
- Administración de cierre de períodos y conciliación de diezmo.

### Base de datos

- PostgreSQL, sin ORM.
- Migraciones versionadas y privilegios separados para aplicación y migraciones.
- Esquemas por usuario/tenant en instalaciones multiusuario.
- Protección de registros cerrados y revisión optimista.
- Las migraciones deben ejecutarse bajo los procedimientos documentados y no a la base equivocada.

## 3. Estructura del repositorio

- `frontend/`: PWA, vistas, controladores, presenters, plantillas, CSS y exportaciones.
- `backend/`: API, autenticación, autorización, validación y cálculos financieros.
- `database/`: esquema, migraciones, scripts y adaptador PostgreSQL.
- `tests/`: pruebas frontend, backend, base de datos, QA, seguridad y E2E.
- `docker/compose/`: Compose de desarrollo y producción.
- `docker/`: configuración de proxy y TLS local.
- `scripts/`: ejecución, publicación y limpieza de entornos.
- `docs/`: documentación técnica, operativa y de QA.

Los manifiestos npm están separados por paquete y en la raíz existe orquestación general.

## 4. Flujo de datos y operaciones

1. El navegador obtiene el estado remoto y conserva una copia local.
2. Las mutaciones se sincronizan mediante la API de estado.
3. El backend valida estructura y relaciones antes de persistir.
4. Las métricas se calculan por el rango seleccionado.
5. Los períodos cerrados protegen movimientos y registros históricos.
6. Las plantillas usan escape HTML por defecto.

Las operaciones críticas usan confirmaciones, revisión esperada y protección adicional en backend. El cierre de período no debe considerarse reversible.

## 5. API HTTP

Las convenciones generales incluyen autenticación por sesión, respuestas JSON y cabeceras CSRF en mutaciones.

Superficies documentadas:

- Salud: `/api/health`.
- OAuth y sesión: Google login/callback, sesión y logout.
- Estado: consulta, escritura, respaldo/restauración y reinicio.
- Métricas: rangos y cifras financieras.
- Gastos: vista previa de fórmulas.
- Proyecciones.
- Conciliación de diezmo y gastos recurrentes.
- Administración: usuarios, permisos y datos administrativos.
- Historial y eliminación de períodos cerrados.

Los contratos HTTP deben conservarse salvo cambios deliberados y probados.

## 6. Autenticación, sesiones y seguridad

- Inicio de sesión Google.
- Protección PKCE, nonce, state y validación de emisor.
- Sesiones aleatorias guardadas como hash.
- Cookies `HttpOnly`, `SameSite=Lax` y `Secure` según el entorno.
- CSRF en mutaciones.
- Identificador de pestaña vinculado a la sesión.
- Control de acceso por rol para administración.
- Aislamiento por esquema o contexto autorizado.
- Límites de tasa en API/OAuth.
- Cabeceras CSP, HSTS, Permissions-Policy y anti-sniffing.
- Separación de credenciales y bases entre desarrollo, pruebas y producción.

Los documentos señalan como riesgos altos o medios una URL mal configurada, credenciales reales expuestas, OAuth real sin credenciales controladas y pruebas visuales sin base comparativa estable.

## 7. Configuración, Docker y despliegue

### Desarrollo local

- Compose construye imágenes desde el código local.
- PostgreSQL interno no se publica al host en producción.
- En desarrollo, el puerto publicado puede limitarse a `127.0.0.1`.
- Existe un proxy HTTPS local opcional para OAuth.
- Los scripts deben usarse desde la raíz y con archivos de entorno separados.

### Producción

- Compose de producción usa imágenes publicadas.
- Deben configurarse dominios HTTPS, OAuth, PostgreSQL y credenciales de despliegue reales.
- Las credenciales de producción deben ser diferentes a las de desarrollo.
- Los volúmenes y datos son persistentes; eliminarlos es irreversible.

### Vercel

- Desarrollo y producción deben usar bases separadas.
- Las variables sensibles deben configurarse como secretos del proveedor.
- Las migraciones deben ejecutarse con la URL administrativa correcta.
- Se recomienda despliegues con HTTPS real y OAuth configurado para el dominio objetivo.

#### Sincronización opcional con Google Calendar

Para habilitar la conexión por usuario, activa Google Calendar API en el proyecto de Google Cloud y agrega a **Authorized redirect URIs** ambos URI exactos del cliente OAuth web:

- `https://<dominio>/api/auth/google/callback` para iniciar sesión.
- `https://<dominio>/api/calendar/google/callback` para Google Calendar.

El despliegue de producción sincroniza `GOOGLE_CALENDAR_REDIRECT_URI` desde GitHub Actions hacia el entorno Production de Vercel antes de compilar. Si el secreto no está disponible para el workflow, deriva el URI desde el dominio estable del despliegue y emite una advertencia. Configura el secreto con el URI HTTPS de Calendar si necesitas sobrescribir ese valor. Configura también en Vercel:

- `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` del cliente OAuth web existente.
- `GOOGLE_REDIRECT_URI` con el URI HTTPS de inicio de sesión.
- `FISIOCLARA_CALENDAR_TOKEN_KEY` como una clave aleatoria de 32 bytes en Base64, por ejemplo generada con `openssl rand -base64 32`. Mantén la misma clave al rotar despliegues; cambiarla sin volver a conectar las cuentas impide descifrar los tokens existentes.

La aplicación solicita `calendar.events`, sincroniza solo hacia el calendario principal y almacena los tokens de renovación cifrados en cada esquema de usuario. Los eventos privados incluyen nombre del paciente, servicios, valor, lugar, fecha, hora y estado; no se envían notas clínicas ni teléfonos. La interfaz informa qué datos se comparten antes de conectar. La cola se procesa después de guardar cambios y el cron diario existente sirve como respaldo de reintentos, sin sondeo periódico frecuente. Desconectar elimina la credencial local y solicita a Google revocar el permiso; los eventos ya creados se conservan en Google Calendar.

### Neon

- Neon proporciona PostgreSQL, no necesariamente el frontend ni el backend.
- `DATABASE_URL` se usa para consultas con pool y `DATABASE_URL_UNPOOLED` para operaciones directas/migraciones.
- Los contextos locales de Neon deben mantenerse fuera de Git.

## 8. Diseño visual y experiencia de usuario

El frontend pasó por transformaciones Material 3 y una capa premium posterior.

Principios consolidados:

- Paleta verde/teal profesional con superficies neutras.
- Tipografía legible y jerarquía clara.
- Bordes, radios y elevaciones coherentes.
- Navegación primaria diferenciada de acciones secundarias.
- Estados vacíos con orientación.
- Modales y hojas inferiores adaptadas a escritorio y móvil.
- Carruseles de períodos y filtros adaptables.
- Controles táctiles de al menos tamaños apropiados.
- Reducción de contenido repetido y revelado progresivo de información secundaria.

Auditorías posteriores identificaron y abordaron:

- Contadores `undefined` en fallbacks de Resumen.
- Navegación y anchos inconsistentes entre Agenda y Dinero.
- Espaciado móvil que no se aplicaba por contenedores incorrectos.
- Cuadrículas de servicios/personas desalineadas.
- Acciones de Gastos con tamaños y estilos desiguales.
- Texto secundario con contraste insuficiente.
- Indicadores financieros repetidos.
- Necesidad de una sola personalización de período en contextos apropiados.
- Ayuda y navegación que podían ser más simples y directas.

## 9. Navegación y vistas principales

### Resumen

- Métricas del período.
- Ganancia o saldo estimado.
- Ingresos, gastos, citas realizadas y pendiente por cobrar.
- Agenda del día.
- Navegación y personalización de períodos.

### Agenda

- Citas, pacientes y servicios.
- Filtros por estado.
- Períodos diarios, semanales, quincenales, mensuales, trimestrales, semestrales y anuales.
- Recurrencias, pagos y estados de citas.
- Acciones de creación, edición y cancelación según restricciones.

### Dinero

- Ingresos manuales y cobros asociados a citas.
- Gastos pagados y pendientes.
- Categorías y frecuencia de gastos.
- Apartados o dinero reservado y ahorro.
- Diezmo y aportes.
- Análisis financiero y proyección.
- Cierre de períodos desde el contexto apropiado.

### Historial

- Períodos cerrados.
- Movimientos asociados.
- Cifras consolidadas.
- Descargas en formatos disponibles.
- Restricciones para borrar o modificar períodos cerrados.

## 10. Períodos financieros

Las vistas ofrecen periodicidades diaria, semanal, quincenal, mensual, trimestral, semestral y anual. Los períodos pueden usar valores naturales del calendario o rangos personalizados según la frecuencia.

Puntos operativos:

- El usuario debe saber qué período está consultado y qué fechas comprende.
- La navegación puede avanzar o retroceder sin cerrar automáticamente el período anterior.
- Los movimientos quedan asociados al período seleccionado o a su fecha efectiva según la lógica del módulo.
- Las personalizaciones pueden estar bloqueadas cuando el período tiene movimientos o está cerrado.
- Un período cerrado conserva citas, ingresos, gastos y aportes según las reglas de la aplicación.
- Cierres están protegidos por requisitos de rango, movimientos y superposición.

Al cerrar un período se archivan los movimientos permitidos y se restringen modificaciones posteriores. Es una operación destructiva desde el punto de vista operativo y debe explicarse antes de confirmar.

## 11. Diezmo, ganancia y apartados

La documentación distingue:

- Ingresos recibidos.
- Gastos pagados.
- Ganancia antes de reglas.
- Diezmo confirmado o estimado.
- Ganancia posterior al diezmo.
- Dinero reservado mediante reglas y aportes.

El diezmo se calcula con la regla configurada sobre la base definida por el sistema y no debe presentarse como definitivo mientras el período está abierto si la aplicación lo marca como estimado. La documentación recomienda explicar siempre sobre qué valor se calcula y cuándo se confirma.

“Apartados” es el término técnico conservado en partes de la interfaz para reglas y dinero reservado. La presentación de usuario debe acompañarlo con lenguaje cotidiano, por ejemplo «dinero reservado».

## 12. Centro de ayuda y onboarding

El sistema incluye:

- Botón flotante de ayuda.
- Centro lateral/panel responsive.
- Guías paso a paso.
- Checklist de primeros pasos.
- FAQ agrupadas.
- Recorridos contextuales.
- Explicaciones de práctica sin guardar cambios.

La ayuda debe cubrir navegación, configuración inicial, servicios, pacientes, citas, ingresos, gastos, períodos, diezmo, indicadores, cierres, respaldo y administración.

Las instrucciones deben coincidir con los selectores reales y evitar abrir o cerrar vistas inesperadamente. Los recorridos se diseñaron para practicar sin modificar datos reales.

## 13. Pruebas y QA

Tipos de cobertura:

- Pruebas unitarias frontend y backend.
- Pruebas de dominio y presentadores.
- Pruebas de base de datos y migraciones.
- Pruebas de seguridad.
- Integración API/estado.
- Playwright E2E.
- Pruebas responsive y visuales.
- Pruebas de carga o resistencia cuando el entorno lo permite.
- OAuth real y despliegue real con cuentas/entornos controlados.

Comandos generales documentados:

- `npm run build`.
- `npm run test:frontend`.
- `npm run test:backend`.
- `npm run test:database`.
- `npm run test:e2e`.
- Suites `qa:*` para cobertura completa, seguridad, regresión, rendimiento y matrices.

Resultados consolidados reportados en distintos documentos incluyen cientos de pruebas unitarias y suites E2E en varios navegadores. Algunos documentos son históricos y sus cifras pueden quedar desactualizadas; se debe considerar la ejecución más reciente.

## 14. Hallazgos de QA y seguridad

Fortalezas reportadas:

- Separación clara de capas.
- Migraciones versionadas.
- Validación integral del estado.
- Protección de períodos cerrados.
- Presencia de Playwright y suites de dominio.

Defectos o riesgos documentados:

- Compatibilidad PostgreSQL 16 respecto a directivas generadas por PostgreSQL 17.
- Precondiciones E2E obsoletas.
- Riesgos de configurar una URL contra una base no aislada.
- Necesidad de rotar credenciales si fueron expuestas.
- OAuth real no puede automatizarse sin credenciales controladas.
- Pruebas visuales necesitan comparativas estables.
- Pruebas locales no sustituyen producción.
- Cobertura incompleta en OAuth completo, cierres administrativos multiusuario, cross-browser exhaustivo y resistencia prolongada.

## 15. Limitaciones de testing

- OAuth real depende de cuentas y consentimiento externo.
- Reproducción visual debe comparar la misma versión, navegador y datos.
- Carga local no sustituye rendimiento de producción.
- Entornos externos pueden depender de DNS, proxy, TLS y secretos.
- La limpieza y aislamiento de bases es parte esencial de las pruebas.
- Las cuentas reales no deben usarse como datos de prueba.

## 16. Problemas pendientes o reiterados

- Mantener actualizadas las cifras de ejecución QA.
- Ejecutar OAuth real y despliegue real con credenciales controladas.
- Ampliar pruebas visuales cross-browser y matrices responsive.
- Verificar recuperación prolongada y carga sostenida.
- Completar pruebas reales de usuario en flujos críticos.
- Mantener Ayuda y recorridos sincronizados con la interfaz.
- Revisar que términos financieros sean comprensibles sin alterar fórmulas.

## 17. Estado de UX/UI consolidado

Auditorías UX/UI documentaron:

- Necesidad de contenido financiero más claro y menos repetitivo.
- Importancia de jerarquía visual y estados vacíos orientadores.
- Navegación secundaria demasiado ancha o inconsistente.
- Espaciados móvil que podían no aplicarse.
- Acciones secundarias con estilos débiles o tamaños desiguales.
- Indicadores técnicos o términos financieros difíciles de comprender.
- Necesidad de no ocultar funciones importantes tras demasiados desplegables.

Intervenciones posteriores buscaban:

- Navegación horizontal limpia en escritorio y compacta en móvil.
- Tarjetas y superficies más consistentes.
- Ayuda más detallada y contextual.
- Lenguaje cotidiano junto a términos precisos.
- Formularios con instrucciones cercanas al campo.
- Confirmaciones claras para operaciones destructivas.
- Controles táctiles y modales dentro del viewport.

Estas mejoras deben verificarse en el entorno desplegado y con datos reales.

## 18. Documentación operativa relacionada

La documentación anterior cubre además:

- Docker y Docker Hub.
- Migraciones PostgreSQL.
- Esquema y Neon.
- API HTTP.
- Guía de testing.
- Estrategia y catálogo de casos.
- Inventario de testing.
- Limitaciones de pruebas.
- Reportes de ejecución.
- Pruebas manuales de proyección.
- Auditorías y informes finales por fase.
- Informes de transformación Material 3 y premium.

Para cambios futuros, la fuente de verdad debe ser el código actual y las pruebas más recientes; los informes históricos deben tratarse como registros de fases anteriores.

## 19. Rutas de usuario y administración

La aplicación principal utiliza rutas amigables para las vistas principales:

- `/resumen`: panorama financiero y citas del día.
- `/agenda`: citas, pacientes y servicios.
- `/dinero`: ingresos, gastos, apartados, análisis y proyección.
- `/historial`: períodos cerrados y movimientos.

El portal administrativo puede estar disponible en una ruta o aplicación separada según el despliegue y las autorizaciones. Los usuarios administradores pueden revisar cuentas, permisos y ciertos datos financieros en modo controlado.

## 20. Endpoints principales

Los endpoints HTTP documentados incluyen:

- `GET /api/health`.
- `GET|POST /api/auth/google`, `GET /api/auth/google/callback`, `GET /api/auth/session` y `POST /api/auth/logout`.
- `GET|PUT /api/state`.
- `POST /api/state/reset` y `POST /api/backup/restore`.
- `POST /api/periods/closed/delete`.
- `GET /api/metrics`.
- `POST /api/expenses/formula/preview`.
- `GET /api/finance/projections`.
- `POST /api/tithe/reconcile`.
- `GET|POST /api/cron/recurring-expenses`.
- `/api/admin/*` para operaciones administrativas autorizadas.
- `/api/onboarding/progress` para progreso de ayuda y recorridos.

Las rutas exactas deben verificarse en `backend/src/routes`, `backend/src/router.js` y `backend/src/server.js` antes de integrar clientes externos.

## 21. Modelo funcional de datos

Los conceptos principales del estado de FisioClara incluyen:

- Pacientes y sus datos administrativos.
- Servicios, precios, duración y ubicación habitual.
- Citas, recurrencias, estados, pagos y relaciones con servicios/pacientes.
- Cobros, ingresos manuales, fuentes y devoluciones.
- Gastos, categorías, frecuencia y estado de pago.
- Reglas de ahorro/apartados y entregas o aportes.
- Regla de diezmo y cálculo asociado.
- Configuración de períodos por frecuencia y rangos personalizados.
- Períodos cerrados y movimientos archivados.
- Preferencias visuales y progreso de onboarding.
- Usuarios, sesiones y datos administrativos autorizados.

No se debe cambiar el modelo de datos ni las reglas financieras solo por motivos visuales.

## 22. Organización del frontend

Capas principales:

- `frontend/src/core/`: estado, API, rutas, plantillas y utilidades.
- `frontend/src/controllers/`: coordinación de acciones de cada vista.
- `frontend/src/presenters/`: preparación de modelos para plantillas.
- `frontend/src/views/`: renderizado específico de Resumen, Agenda, Dinero e historial.
- `frontend/src/onboarding/`: ayuda, recorridos y progreso.
- `frontend/templates/`: páginas, vistas y modales.
- `frontend/assets/css/`: tokens, layout, componentes y CSS responsive.
- `frontend/public/`: recursos PWA.

El diseño reutiliza plantillas y componentes compartidos siempre que sea razonable. La compilación genera los artefactos distribuidos en `frontend/dist/`.

## 23. Comandos de desarrollo y pruebas

Desde la raíz:

- `npm run build`: compila el frontend.
- `npm run test:frontend`: pruebas unitarias frontend.
- `npm run test:backend`: pruebas backend.
- `npm run test:database`: pruebas de base de datos.
- `npm run test:e2e`: suites Playwright frontend con PostgreSQL configurado.
- `npm run qa:unit`: unidades QA.
- `npm run qa:integration`: integración QA.
- `npm run qa:security`: seguridad.
- `npm run qa:e2e:matrix`: matriz Playwright de escritorio y móvil.
- `npm run qa:all`: conjunto amplio de guardas, compilación, QA y suites disponibles.

Los scripts pueden requerir Docker, PostgreSQL, variables de entorno, OAuth real o bases controladas. Los secretos no deben copiarse a reportes ni confirmarse en Git.

## 24. Docker

Los manifiestos Compose están en `docker/compose/`. Los scripts de raíz orquestan desarrollo, producción y limpieza.

Operaciones habituales:

- Desarrollo: `./scripts/run-development.sh`.
- Logs: Compose con el proyecto y archivo de entorno adecuados.
- Producción: `./scripts/run-production.sh`.
- Publicación de imágenes: `./scripts/publish-dockerhub.sh`.
- Eliminación irreversible: `./scripts/remove-fisioclara.sh`.

El proxy HTTPS local opcional usa el perfil `local-https` y puede ser necesario para OAuth local.

## 25. Migraciones y esquema

Las migraciones están versionadas en `database/migrations/` y se apoyan en scripts y chequeos del paquete `database/`.

Comprobaciones comunes:

- `npm --prefix database run check`.
- `npm --prefix database test`.
- `npm --prefix database run schema:check`.
- Scripts de migración Neon según la configuración del proyecto.

Una URL de aplicación no debe confundirse con una URL administrativa de migraciones. PostgreSQL debe estar aislado y la política de seguridad del esquema debe revisarse antes de desplegar.

## 26. Seguridad operativa

- Mantener secretos fuera de Git y reportes.
- Usar bases separadas para desarrollo, pruebas y producción.
- Rotar credenciales si podrían haber sido expuestas.
- Mantener PostgreSQL protegido y sin privilegios innecesarios.
- Conservar CSRF, autorización y validación de sesiones.
- Revisar cabeceras, OAuth, CSP y cookies en producción.
- No usar cuentas reales como datos de prueba.
- Confirmar cualquier operación destructiva y su alcance.

## 27. Estado actual conocido

El proyecto contiene documentación histórica que puede citar cifras o estados de fases anteriores. Se deben usar como registro, no como sustituto del estado actual del código y de la ejecución más reciente.

Los pendientes comunes mencionados por auditorías incluyen:

- OAuth real con cuentas controladas.
- Pruebas visuales cross-browser más amplias.
- Pruebas reales de usuario.
- Resistencia prolongada y carga sostenida.
- Ejecución completa de suites con secretos y bases disponibles.
- Sincronización continua entre interfaz, ayuda y recorridos.

## 28. Criterios para cambiar el proyecto

Antes de modificar el frontend:

1. Comprender la vista, su controlador y presenter.
2. Revisar plantilla y CSS asociado.
3. Conservar contratos API y reglas financieras.
4. Considerar escritorio y smartphone.
5. Verificar accesibilidad y estados vacíos/carga/error.
6. Ejecutar build y pruebas relacionadas.

Antes de modificar base de datos o backend:

1. Revisar migraciones y aislamiento de esquema.
2. Separar URL de aplicación y migraciones.
3. Conservar autorización, CSRF y sesiones.
4. Ejecutar pruebas de base de datos y seguridad.
5. Evitar usar datos reales para pruebas.

Este README es el único documento consolidado solicitado dentro de `Docs/`. Para decisiones de implementación debe prevalecer el código actual y las pruebas verificables.
