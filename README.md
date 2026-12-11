# Sistema Financiero

Aplicación web progresiva para gestionar agenda, pacientes, servicios, cobros y finanzas. El frontend usa JavaScript ES Modules; la API está desarrollada con Node.js y persiste los datos en PostgreSQL.

## Estructura

- `frontend/`: aplicación web por dominios y capas (`domain/`, `controllers/`, `presenters/`, `views/`, `ui/`), además de recursos, plantillas y Service Worker.
- `backend/`: API HTTP, validaciones y lógica financiera, separadas por responsabilidades:
  - `src/http/` y `src/routes/`: manejo HTTP, autorización, archivos y endpoints.
  - `src/validation/`: validadores por dominio.
  - `src/finance/`: calendario, obligaciones, conciliación, diezmo y métricas por dominio.
- `database/`: esquema, migraciones y adaptador PostgreSQL; también contiene Compose y la configuración local `.env`.
  - `schema/`: estructura SQL dividida por dominios.
  - `src/state/read/` y `src/state/write/`: lectura y persistencia divididas por catálogos, citas, pagos, gastos, apartados y auditoría.
- `tests/`: pruebas centralizadas por capa:
  - `frontend/`: pruebas unitarias y E2E en `tests/frontend/e2e/`.
  - `backend/`: pruebas de API, reglas financieras y datos de demostración.
  - `database/`: pruebas del adaptador PostgreSQL y sus migraciones.
- `pront maestro.txt`: referencia de requisitos y reglas del negocio.

## Requisitos

- Node.js 24 o superior.
- Docker Compose.
- Chromium para ejecutar las pruebas E2E.

## Configuración e inicio

### PostgreSQL y pgAdmin

Configura las credenciales locales en `database/.env`. El archivo está excluido de Git: no lo compartas ni lo subas al repositorio. Debe incluir `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `PGADMIN_DEFAULT_EMAIL`, `PGADMIN_DEFAULT_PASSWORD` y `PGADMIN_PORT`. Mantén los datos de conexión de `DATABASE_URL` sincronizados con las variables de PostgreSQL.

Desde la raíz del proyecto:

```sh
cd database
npm install
docker compose up -d
```

PostgreSQL queda disponible en `127.0.0.1:5433` desde el host y pgAdmin en [http://127.0.0.1:5050](http://127.0.0.1:5050). En pgAdmin, registra PostgreSQL usando el host `postgres`, puerto `5432` y las credenciales configuradas en `.env`.

### Backend

```sh
cd ../backend
npm install
npm start
```

La API queda disponible en [http://127.0.0.1:4175](http://127.0.0.1:4175). El servidor usa `database/.env` para conectarse a PostgreSQL y sirve `frontend/dist/` si existe; de lo contrario, sirve `frontend/`.

### Frontend sin backend

Desde la raíz:

```sh
python3 -m http.server 4173 --directory frontend
```

Este modo permite abrir la interfaz en [http://127.0.0.1:4173](http://127.0.0.1:4173), pero no ofrece sincronización ni métricas del backend.

## Configuración del backend

Además de `DATABASE_URL`, el backend admite estas variables:

- `PG_SCHEMA`: esquema de PostgreSQL; predeterminado `public`.
- `PORT`: puerto HTTP; predeterminado `4175`.
- `HOST`: interfaz HTTP; predeterminada `127.0.0.1`.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI`: credenciales y URL de retorno OAuth del servidor.
- `FISIOCLARA_ALLOWED_EMAIL`: uno o varios correos Google autorizados, separados por comas. Para escoger una cuenta en cada inicio, agrega cada correo permitido aquí y también a la lista de usuarios de prueba de Google Auth Platform.
- `FISIOCLARA_AUTH_REQUIRED`: requiere autenticación Google; activado por defecto. Solo se puede desactivar explícitamente para pruebas o desarrollo aislado.
- `FISIOCLARA_ACCESS_KEY`: clave Bearer alternativa solo cuando se desactiva explícitamente el login Google.
- `FISIOCLARA_SECURE_COOKIES`: fuerza el atributo `Secure`; se activa automáticamente con `NODE_ENV=production`.
- `FISIOCLARA_STATIC_DIR`: directorio estático opcional; por defecto `frontend/dist/` si existe o `frontend/`.

El acceso se hace con **Continuar con Google** (OpenID Connect); FisioClara nunca solicita ni almacena la contraseña de Google. El servidor valida la identidad y limita el acceso a la lista de correos configurada. Para configurarlo, crea un cliente OAuth de tipo aplicación web en Google Cloud, registra como URI de redirección exacta el valor de `GOOGLE_REDIRECT_URI` (por ejemplo, `http://localhost:4175/api/auth/google/callback` para desarrollo local) y configura las cuatro variables anteriores en `database/.env`. En producción usa exclusivamente HTTPS. La sesión se guarda en PostgreSQL como hash de un token aleatorio, se entrega en una cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción, y las escrituras API requieren token CSRF. El login solicita solo identidad y correo; el permiso de Google Calendar se agregará como autorización separada.

## Datos y persistencia

La base de datos organiza pacientes, citas, series, servicios, cobros, asignaciones de pago, gastos categorizados, apartados e historiales en relaciones con claves foráneas y restricciones. El estado de la aplicación no se almacena en columnas `JSON`/`JSONB`; las listas heredadas sin modelo activo (`recordatorios` y `obligaciones`) solo se aceptan vacías.

Las escrituras se ejecutan en transacciones y usan control optimista por revisión. Las migraciones convierten los datos conocidos y se detienen ante contenido heredado sin mapeo para evitar descartarlo silenciosamente. Los historiales y referencias a citas o servicios eliminados conservan instantáneas de contexto.

El backend es la fuente de verdad para métricas, obligaciones recurrentes, proyecciones y deducciones de diezmo. Si PostgreSQL no está disponible, la aplicación puede conservar datos localmente, pero no sincroniza ni garantiza métricas actualizadas.

En **Apartados**, una regla de ahorro puede calcularse sobre ingresos brutos, ganancia después de gastos antes del diezmo, o ganancia después del diezmo. El cálculo usa el importe definitivo si el período cerró y el provisional mientras esté abierto.

En **Agenda**, una cita puede repetirse cada cierta cantidad de semanas, en días seleccionados, con fin por cantidad o fecha. Se pueden programar hasta 365 citas por serie. Al editar una cita repetida se puede aplicar el cambio solo a esa cita, a esa y las siguientes o a toda la serie; los pagos registrados no se modifican.

## API

- `GET /api/health`: estado del servidor y PostgreSQL.
- `GET /api/state`: estado completo y revisión actual.
- `PUT /api/state`: valida y persiste el estado en una transacción.
- `POST /api/backup/restore`: valida y restaura un respaldo JSON.
- `POST /api/state/reset`: reinicia el estado a los catálogos predeterminados.
- `GET /api/metrics?start=YYYY-MM-DD&end=YYYY-MM-DD&period=1m&basis=pago`: métricas, obligaciones, resultados y proyecciones. `basis=ocurrencia` calcula gastos por fecha económica; `pago` (predeterminado) usa la fecha de desembolso para el flujo real.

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
