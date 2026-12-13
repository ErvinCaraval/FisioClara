# Sistema Financiero

Aplicación web progresiva para gestionar agenda, pacientes, servicios, cobros y finanzas. El frontend usa JavaScript ES Modules; la API está desarrollada con Node.js y persiste los datos en PostgreSQL.

## Estructura

- `frontend/`: páginas de entrada en `pages/`, aplicación JavaScript modular por dominios y capas en `src/` (`domain/`, `controllers/`, `presenters/`, `views/`, `ui/`), recursos en `assets/`, plantillas en `templates/` y Service Worker.
- `backend/`: API HTTP, validaciones y lógica financiera, separadas por responsabilidades:
  - `src/http/` y `src/routes/`: manejo HTTP, autorización, archivos y endpoints.
  - `src/validation/`: validadores por dominio.
  - `src/finance/`: calendario, conciliación, diezmo y métricas por dominio.
- `database/`: esquema, migraciones y adaptador PostgreSQL; también contiene Compose y la configuración local `.env`.
  - `schema/`: estructura SQL dividida por dominios.
  - `src/state/read/` y `src/state/write/`: lectura y persistencia divididas por catálogos, citas, pagos, gastos, apartados y auditoría.
- `tests/`: pruebas centralizadas por capa:
  - `frontend/`: pruebas unitarias y E2E en `tests/frontend/e2e/`.
  - `backend/`: pruebas de API, reglas financieras y datos de demostración.
  - `database/`: pruebas del adaptador PostgreSQL y sus migraciones.

## Requisitos

- Node.js 24.x.
- Docker Compose.
- Chromium para ejecutar las pruebas E2E.

## Configuración e inicio

### PostgreSQL y pgAdmin

Toda la configuración local se guarda en el `.env` de la raíz del proyecto, que está excluido de Git. Si todavía no existe, créalo en la raíz y configura allí las variables descritas en esta sección y en `DOCKER.md`; si ya existe, conserva sus credenciales y agrega las claves necesarias. Backend, frontend, pruebas y Compose leen este mismo archivo. `DATABASE_MIGRATIONS_URL` es opcional y, si no se define, usa `DATABASE_URL`. Mantén los datos de conexión de `DATABASE_URL` sincronizados con las variables de PostgreSQL.

Desde la raíz del proyecto, inicia PostgreSQL y pgAdmin con:

```sh
docker compose --env-file .env -f database/compose.yaml up -d
```

PostgreSQL queda disponible en `127.0.0.1:5433` desde el host y pgAdmin en [http://127.0.0.1:5050](http://127.0.0.1:5050). En pgAdmin, registra PostgreSQL usando el host `postgres`, puerto `5432` y las credenciales del `.env` de la raíz.

Las opciones de periodo (`1d`, `7d`, `15d`, `1m`, `3m`, `6m`, `1y`) se centralizan en `opciones_periodo`. `periodos_financieros` conserva los rangos concretos de fechas y sus vínculos con cobros, gastos y entregas de apartados.

Para usar HTTPS en desarrollo local, desde la raíz del proyecto genera un certificado de prueba:

```sh
mkdir -p backend/.local-certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout backend/.local-certs/localhost-key.pem \
  -out backend/.local-certs/localhost-cert.pem \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
chmod 600 backend/.local-certs/localhost-key.pem
```

En el `.env` de la raíz, configura `HTTPS_KEY_FILE=.local-certs/localhost-key.pem`, `HTTPS_CERT_FILE=.local-certs/localhost-cert.pem` y `GOOGLE_REDIRECT_URI=https://localhost:4173/api/auth/google/callback`. Reinicia ambos servidores y abre [https://localhost:4173](https://localhost:4173). El certificado local es autofirmado y el navegador mostrará una advertencia; no uses este certificado para producción. Agrega esa URI de retorno HTTPS en el cliente OAuth de Google Cloud.

### Backend

```sh
cd ../backend
npm install
npm start
```

El backend usa el `.env` de la raíz para conectarse a PostgreSQL y atiende únicamente la API en el puerto `4175` (o el valor de `PORT`). No sirve páginas ni archivos estáticos del frontend. La URL que imprime al iniciar es la dirección del backend, no la interfaz de usuario.

La interfaz y sus rutas viven en el servidor del frontend: `/resumen`, `/agenda`, `/dinero`, `/historial` y `/admin`. El frontend reenvía las peticiones `/api` al backend bajo el mismo origen.

### Desarrollo del frontend separado del backend

El frontend tiene un servidor de desarrollo propio. Inicia PostgreSQL y el backend como se indica arriba; luego, en otra terminal, desde `frontend/`:

```sh
npm run dev
```

Abre [https://localhost:4173](https://localhost:4173). Vite requiere `HTTPS_KEY_FILE` y `HTTPS_CERT_FILE` en el `.env` de la raíz y no inicia el frontend si faltan; usa el certificado configurado y reenvía `/api` al backend para que el login, la sesión, la sincronización y las métricas sigan usando PostgreSQL. Las rutas `/agenda`, `/dinero`, `/historial` y `/admin` también se pueden abrir directamente.

Si el backend usa otra dirección, define `FISIOCLARA_API_PROXY_TARGET` antes de iniciar el servidor frontend. Para login Google en este modo local, configura y registra exactamente `https://localhost:4173/api/auth/google/callback`.

Para probar el build compilado localmente, ejecuta `npm run build` y luego `npm run preview` desde `frontend/`; este servidor del frontend también reenvía `/api` al backend. Para producción, publica `frontend/dist/` en un alojamiento estático y configura allí (o en un proxy inverso delante del frontend) el reenvío de `/api` al backend bajo el mismo dominio. Configura `GOOGLE_REDIRECT_URI` con `/api/auth/google/callback` de ese dominio y usa HTTPS. El backend no sirve ni compila el frontend.

## Configuración del backend

Además de `DATABASE_URL`, el backend admite estas variables:

- `PG_SCHEMA`: esquema de PostgreSQL; predeterminado `public`.
- `DATABASE_MIGRATIONS_URL`: conexión opcional para crear el esquema y aplicar migraciones. En producción, configúrala con un rol propietario/gestor del esquema, distinto del rol de `DATABASE_URL`.
- `PORT`: puerto HTTP; predeterminado `4175`.
- `HOST`: interfaz HTTP; predeterminada `127.0.0.1`.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI`: credenciales y URL de retorno OAuth del servidor.
- `FISIOCLARA_ALLOWED_EMAIL`: correo Google del titular de los datos existentes. Se usa para vincular esos datos con la cuenta correcta al activar el acceso multiusuario; no limita el registro de otras cuentas verificadas.
- `FISIOCLARA_INITIAL_ADMIN_EMAIL`: correo Google verificado que puede convertirse en el primer administrador cuando todavía no haya uno activo. Los demás registros siguen pendientes.
- `FISIOCLARA_AUTH_REQUIRED`: requiere autenticación Google; activado por defecto. Solo se puede desactivar explícitamente para pruebas o desarrollo aislado.
- `FISIOCLARA_ACCESS_KEY`: clave Bearer alternativa solo cuando se desactiva explícitamente el login Google.
- `FISIOCLARA_SECURE_COOKIES`: fuerza el atributo `Secure`; se activa automáticamente con `NODE_ENV=production`.

Al iniciar, el backend usa `DATABASE_MIGRATIONS_URL` para aplicar las migraciones y concede al rol conectado por `DATABASE_URL` permisos de uso del esquema, lectura/escritura de tablas y uso de secuencias. También configura esos permisos por defecto para las tablas y secuencias que creen futuras migraciones. Para que esto funcione, el rol de migraciones debe poder crear/modificar los objetos del esquema y conceder permisos sobre ellos; no necesita ser superusuario. En producción, el rol de `DATABASE_URL` no debe ser propietario de la base ni tener permisos de superusuario. Si las tablas ya existen y pertenecen a otro rol, transfiere su propiedad al rol de migraciones o concede los permisos necesarios antes de separar las conexiones.

Esta separación limita los permisos usados por las peticiones normales de la aplicación. Como las migraciones se ejecutan al iniciar, ambas conexiones se configuran en el backend; para mantener las credenciales de migración fuera del proceso web, las migraciones deben ejecutarse como una tarea separada.

Para evitar un enlace de activación manual, configura `FISIOCLARA_INITIAL_ADMIN_EMAIL` con el correo exacto de la persona administradora antes de su primer acceso. Cuando esa cuenta inicie sesión con Google y el correo esté verificado, se activa como administradora solo si no existe ya otro administrador activo. Los demás usuarios siguen requiriendo aprobación. El proceso es transaccional y de un solo uso. Como alternativa de recuperación, si no se configuró el correo inicial, se puede generar un enlace de instalación seguro:

```sh
npm run admin:setup-link
```

Entrega el enlace HTTPS que imprime directamente a la persona administradora; vence en 24 horas y se consume en el inicio de sesión verificado. No se puede generar si ya existe un administrador activo. Después del primer administrador, las cuentas se gestionan desde `/admin`; solo se puede promover una cuenta activa, el sistema protege al último administrador y no permite cambiar el propio rol.

El acceso se hace con **Continuar con Google** (OpenID Connect); FisioClara nunca solicita ni almacena la contraseña de Google. Crea un cliente OAuth de tipo aplicación web, registra como URI de redirección exacta el valor de `GOOGLE_REDIRECT_URI` y configura `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI` en el `.env` de la raíz. Las cuentas Google con correo verificado pueden solicitar acceso; cada identidad estable queda asociada a un usuario propio, pero no recibe acceso hasta que un administrador la apruebe. La administración se encuentra en la página separada `/admin`: el administrador puede aprobar, bloquear y reactivar cuentas, asignar o retirar el rol de administrador, y consultar únicamente el historial financiero de cada espacio. El detalle usa el mismo formato y cálculos de **Historial de períodos**, con gráficos y movimientos archivados; el backend consulta y devuelve solo los campos financieros necesarios para esa vista. Los accesos administrativos al historial y las decisiones de acceso se registran en PostgreSQL. El bloqueo revoca las sesiones existentes; no se puede bloquear la propia cuenta ni al último administrador activo. En producción usa exclusivamente HTTPS. La sesión se guarda en PostgreSQL como hash de un token aleatorio, se entrega en una cookie `HttpOnly`, `SameSite=Lax` y `Secure` cuando HTTPS está activo, y las escrituras API requieren token CSRF. Cada usuario tiene una sesión activa vinculada a la pestaña que inició el acceso; iniciar sesión otra vez con la misma cuenta invalida su sesión anterior, pero no la de otros usuarios. Para cambiar de cuenta, cierra sesión y vuelve a entrar con Google; Google permite escoger la cuenta. El login solicita solo identidad y correo; el permiso de Google Calendar se agregará como autorización separada.

Los datos actuales de una instalación existente permanecen en su esquema PostgreSQL y deben quedar vinculados al titular (`FISIOCLARA_ALLOWED_EMAIL`). Configura ese correo antes del primer acceso multiusuario. Cada cuenta adicional recibe un esquema PostgreSQL independiente, inicializado al autenticarse; las consultas API y el procesamiento de gastos recurrentes se ejecutan dentro del esquema correspondiente a la sesión. En instalaciones nuevas sin titular configurado, ninguna cuenta adopta datos heredados sin asignación. Si el correo titular ya quedó registrado en otro espacio, el servidor avisa y no combina ni reasigna datos automáticamente. El almacenamiento local del navegador también usa una clave separada por usuario.

## Datos y persistencia

La base de datos organiza pacientes, citas, series, servicios, cobros individuales, vínculos de cobro a cita, gastos categorizados, apartados e historiales en relaciones con claves foráneas y restricciones. El estado de la aplicación no se almacena en columnas `JSON`/`JSONB`.

Las escrituras se ejecutan en transacciones y usan control optimista por revisión. Las migraciones convierten los datos conocidos y se detienen ante contenido heredado sin mapeo para evitar descartarlo silenciosamente. Los historiales y referencias a citas o servicios eliminados conservan instantáneas de contexto.

Para generar un único SQL de instalación de la versión actual para una base nueva y vacía, ejecuta `npm --prefix database run schema:generate`; el archivo resultante es `database/schema.sql`. Combina los módulos del esquema y las migraciones en orden, y registra las versiones aplicadas para que el backend no las repita. También se regenera automáticamente antes de iniciar el backend y antes de ejecutar `npm --prefix database run check` o `npm --prefix database test`. No contiene datos de negocio y no sirve para actualizar una base existente: para eso, inicia la aplicación y deja que aplique las migraciones pendientes.

El backend es la fuente de verdad para métricas y deducciones de diezmo. Las proyecciones de caja solo consideran citas aún no cobradas y gastos reales ya registrados que siguen pendientes. La frecuencia de una categoría solo clasifica los gastos; una programación recurrente explícita crea una ocurrencia pendiente cuando vence, sin proyectar cargos futuros. Si PostgreSQL no está disponible, la aplicación puede conservar datos localmente, pero no sincroniza ni garantiza métricas actualizadas.

En **Apartados**, una regla de ahorro puede calcularse sobre ingresos brutos, ganancia después de gastos antes del diezmo, o ganancia después del diezmo. El cálculo usa el importe definitivo si el período cerró y el provisional mientras esté abierto.
La estimación provisional del diezmo usa solo las fechas del intervalo recurrente abierto que se solapan con el rango consultado y con la vigencia configurada de la regla; el último intervalo se limita a su fecha final. Resumen, Análisis y el CSV muestran la base y las fechas usadas. Las deducciones definitivas se validan en PostgreSQL contra la base y la regla de porcentaje o monto fijo guardadas.

En **Resumen**, **Dinero** y **Agenda**, el selector conserva los períodos de calendario existentes y permite configurar ciclos consecutivos desde una fecha ancla o un rango exacto inclusivo. Los ciclos mensuales y mayores ajustan los días que no existen en meses cortos sin solapar períodos. La configuración se valida en el servidor y se guarda en PostgreSQL.

Al registrar un ingreso o gasto desde **Dinero** o **Agenda**, se asigna al período financiero seleccionado, aunque su fecha real quede fuera del rango. En **Dinero**, puedes cerrar ese período: la confirmación avisa si el rango termina después de hoy y detalla los movimientos fechados en el futuro que también se archivarán. Los movimientos aún no asignados cuyas fechas caen dentro del rango se incorporan al cierre y quedan protegidos contra edición o eliminación. Los aportes a reglas de ahorro se vinculan al período al cerrarlo, con una instantánea del nombre de la regla; mientras el período exista, no se pueden modificar ni eliminar. Si se elimina el período, el aporte real se conserva y solo se desvincula del historial. Después del cierre, la vista avanza al siguiente período; si la aplicación se abre con un período cerrado todavía seleccionado, también avanza para no volver a mostrar sus cifras en las secciones activas. El Resumen muestra las citas de hoy solo cuando hoy pertenece al período seleccionado. **Historial** conserva los períodos cerrados, separa ingresos brutos y devoluciones, muestra el diezmo registrado, las entregas y el saldo pendiente, presenta por separado el nombre y monto de cada aporte a reglas automáticas y muestra el disponible después del diezmo menos los aportes realmente registrados, compara los saldos antes y después del diezmo, señala los movimientos fechados después del cierre y permite desplegar el detalle sin cambiar las fechas reales. Puedes guardar como PDF un período o el historial completo mediante la impresión del navegador; los archivos Excel `.xlsx` incluyen los aportes y el disponible después de ellos en el resumen, además de las filas de movimientos, tanto para un período como para todo el historial.

Los PDF y libros Excel se generan en el navegador a partir del historial cerrado ya sincronizado. No duplican registros ni requieren endpoints de exportación; el backend y PostgreSQL continúan siendo la fuente persistente de los períodos, movimientos y aportes.

En **Agenda**, una cita puede repetirse cada cierta cantidad de semanas, en días seleccionados, con fin por cantidad o fecha. Se pueden programar hasta 365 citas por serie. Al editar una cita repetida se puede aplicar el cambio solo a esa cita, a esa y las siguientes o a toda la serie; los pagos registrados no se modifican.

## API

- `GET /api/health`: estado del servidor y PostgreSQL.
- `GET /api/admin/users`: lista cuentas y su estado de acceso; requiere una sesión de administrador.
- `PATCH /api/admin/users/:id`: activa o bloquea una cuenta; requiere sesión de administrador y token CSRF.
- `DELETE /api/admin/users/:id`: elimina permanentemente una cuenta no administradora, sus sesiones y todos sus datos; requiere sesión de administrador y token CSRF.
- `GET /api/admin/users/:id/financial-history`: consulta únicamente los movimientos de períodos cerrados de una cuenta; requiere sesión de administrador y registra el acceso.
- `GET /api/state`: estado completo y revisión actual.
- `PUT /api/state`: valida y persiste el estado en una transacción.
- `POST /api/backup/restore`: valida y restaura un respaldo JSON.
- `POST /api/state/reset`: reinicia el estado a los catálogos predeterminados.
- `GET /api/metrics?start=YYYY-MM-DD&end=YYYY-MM-DD&period=1m&basis=pago`: calcula métricas, resultados y proyecciones basadas en movimientos registrados. El rango ya resuelto lo envía la interfaz; `period` es opcional y aporta el contexto de frecuencia. `basis=ocurrencia` calcula gastos por fecha económica; `pago` (predeterminado) usa la fecha de desembolso para el flujo real.

## Pruebas y verificaciones

Las pruebas se guardan en `tests/`, organizadas por frontend, backend y base de datos. Con PostgreSQL iniciado, desde la raíz:

```sh
cd database
npm run check
npm test
cd ../backend
npm test
cd ../frontend
npm test
```

Las pruebas E2E de Playwright se ejecutan desde `frontend/` con PostgreSQL activo y Chromium disponible:

```sh
npm run test:e2e
```

Para ejecutar las pruebas unitarias del frontend junto con las E2E:

```sh
npm run test:all
```

## Modelo relacional y normalización

El esquema separa los datos operativos en tablas relacionadas y usa claves primarias, claves foráneas, restricciones de dominio y tablas puente. Las opciones repetidas se guardan en catálogos; los datos históricos que deben conservarse después de borrar una entidad se guardan como snapshots y no sustituyen las relaciones actuales.

Algunas distinciones importantes:

- `opciones_periodo` contiene el catálogo normalizado de opciones (`1d`, `7d`, `15d`, `1m`, `3m`, `6m`, `1y`). `periodos_financieros` representa intervalos concretos con fechas y movimientos asociados; no es otro catálogo de opciones.
- Los cobros son movimientos individuales y cada cobro se vincula como máximo a una cita. Los pagos parciales y las devoluciones conservan sus propios registros y relaciones.
- Las programaciones recurrentes de gastos son reglas explícitas. Al vencer se materializa un gasto real pendiente; la categoría y su frecuencia por sí solas no crean cargos ni proyecciones.
- Los períodos financieros cerrados conservan los movimientos y snapshots históricos. Las entregas de apartados pueden vincularse al período de cierre sin que el historial dependa de la configuración actual de la regla.
- `usuarios` registra las identidades Google verificadas mediante su identificador estable (`sub`), y `sesiones_autenticacion.usuario_id` las referencia mediante clave foránea. Los datos operativos de cada usuario viven en un esquema PostgreSQL separado; FisioClara no administra ni almacena contraseñas de Google.

El diseño busca mantener las formas normales: los catálogos y hechos distintos se almacenan por separado, las relaciones de varios a varios usan tablas puente y los valores actuales no se duplican en tablas dependientes. Los snapshots de pagos, citas, reglas y auditoría son excepciones deliberadas para conservar el contexto de eventos pasados.

La aplicación y PostgreSQL validan tipos, fechas, importes, dominios y relaciones estructurales. Algunas reglas que abarcan varias filas —por ejemplo, límites acumulados de devoluciones o conflictos horarios— también dependen de la validación transaccional del backend; no se garantiza que un escritor SQL externo aplique esas reglas de negocio.

## Cambios de esquema y verificación

`database/schema.sql` es el instalador generado para una base nueva y vacía. La secuencia de migraciones registrada es la fuente de actualización para bases existentes. Entre los cambios más recientes están el catálogo de opciones de período y la relación de sesiones de autenticación con el usuario único. La migración de autenticación invalida sesiones antiguas para requerir una nueva autenticación, sin eliminar datos de negocio.

Las pruebas E2E deben ejecutarse por separado con PostgreSQL y Chromium disponibles, como se indica arriba. Las pruebas no sustituyen una auditoría de penetración, una prueba de carga ni el respaldo y ensayo de migraciones antes de desplegarlas en otra instancia.
