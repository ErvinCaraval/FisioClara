# Guía de testing

## Preparación

1. Instala PostgreSQL local y crea `fisioclara_local_development`.
2. l
3. Instala dependencias: `npm --prefix backend install`, `npm --prefix database install`, `npm --prefix frontend install`.
4. Configura `DATABASE_URL` para el socket local o usa el fallback seguro del proyecto.
5. Verifica PostgreSQL: `pg_isready --host=/var/run/postgresql --port=5432`.

## Ejecución

```bash
npm run qa:unit
npm run qa:coverage
npm run qa:guard
npm run qa:integration
npm run qa:security
npm run qa:regression
npm run qa:e2e
npm run qa:e2e:matrix
npm run qa:e2e:webkit
npm run qa:e2e:visual
npm run qa:mutation
npm run qa:performance
npm run qa:performance:sustained
npm run qa:performance:long
npm run qa:performance:long
npm run qa:mutation
npm run qa:all
```

`npm run qa:e2e:matrix` ejecuta Chromium, Firefox, WebKit y sus variantes móviles en procesos Playwright separados para evitar interferencias de gráficos y memoria. `npm run qa:e2e:webkit` ejecuta únicamente WebKit y móvil WebKit.

La matriz local exige instalar los motores:

```bash
npx --prefix frontend playwright install --with-deps chromium firefox webkit
```

`npm run qa:all` ejecuta build, validación del esquema, suite QA independiente, suites backend/frontend/base de datos existentes y las suites E2E independientes y heredadas.

Las pruebas QA viven en `tests/qa-suite/` y usan esquemas aleatorios que eliminan al finalizar. Las pruebas que conectan PostgreSQL validan antes de iniciar que ambas URLs apunten a PostgreSQL local y que el nombre de la base identifique desarrollo, test o QA; una URL remota o sin ese marcador detiene el proceso.

`npm run qa:coverage` ejecuta la suite unitaria con cobertura integrada de Node.js. El porcentaje resultante corresponde solo a los módulos cargados por esas pruebas; no representa cobertura total del producto ni sustituye las pruebas de integración y E2E.

`npm run qa:guard` valida por separado que las URLs de PostgreSQL apunten a destinos locales identificados como desarrollo, QA o test. `npm run qa:all` ejecuta esta protección antes de las pruebas, incluidas las suites de base de datos existentes.

## Playwright

Instala Chromium una vez:

```bash
npx --prefix frontend playwright install chromium
```

## Reportes

- Playwright HTML: `tests/qa-suite/reports/playwright/`
- Artefactos: `tests/qa-suite/reports/playwright-artifacts/`
- Rendimiento: `tests/qa-suite/reports/performance.json`

## Añadir casos

1. Añadir una prueba independiente dentro de la categoría correspondiente.
2. Usar datos deterministas y esquemas temporales.
3. Registrar el caso en `TEST_CASES_CATALOG.md`.
4. Ejecutar primero la categoría y luego `npm run qa:all`.

## OAuth real con cuentas controladas

Ejecuta la prueba interactiva en una sesión gráfica:

```bash
npm run qa:oauth-real
```

El navegador solicitará iniciar sesión manualmente. Usa primero `ervin.caravali@correounivalle.edu.co` y luego `dianaibarra1003@gmail.com`. El runner:

- valida que la sesión devuelta corresponda a la cuenta seleccionada;
- exige que Ervin tenga rol de administrador;
- activa a Diana desde el portal administrativo si todavía está pendiente;
- valida que Diana pueda iniciar sesión después de la activación;
- no escribe contraseñas ni secretos en archivos o reportes.

El runner conserva una sesión en `~/.cache/fisioclara-real-oauth`. Si Google rechaza Chromium, instala Google Chrome o Brave y configura su ejecutable:

```bash
FISIOCLARA_REAL_EXECUTABLE=/usr/bin/google-chrome npm run qa:oauth-real
```

## Despliegue real

Verifica salud, sesión anónima y redirección OAuth del despliegue actual:

```bash
npm run qa:deployment-real
```

## Ejecutar todo con un solo comando

```bash
npm run qa:everything
```

Este comando ejecuta únicamente `qa:all` en entorno local aislado. No usa producción, Neon/Vercel, OAuth real ni credenciales externas. Los comandos `qa:oauth-real` y `qa:deployment-real` siguen disponibles por separado solo cuando se quiera probar esos servicios externamente.

## Demostración visible en interfaz

Ejecuta las pruebas con navegador visible y pausas lentas:

```bash
npm run qa:demo
```

La configuración usa Chromium visible y reproduce los flujos principales paso a paso. Para cambiar la velocidad:

```bash
QA_DEMO_SLOW_MO=1500 frontend/node_modules/.bin/playwright test --config tests/qa-suite/e2e/playwright.config.js --project=chromium --headed
```

## Demostración por terminal e interfaz

Muestra cada etapa en terminal y abre la demostración Chromium al llegar a la interfaz:

```bash
npm run qa:demo:terminal
```

## Demostración financiera interactiva

Inicia primero PostgreSQL y luego abre el recorrido visible por los siete periodos:

```bash
sudo pg_ctlcluster 16 main start
npm run qa:interactive-demo
```

Para verlo más lentamente:

```bash
npm run qa:interactive-demo:slow
```

Para ejecutar el recorrido completo en un entorno virtual con límite de 10 minutos:

```bash
npm run qa:interactive-demo:virtual
```

El recorrido mostrará un periodo a la vez y conservará los datos para que puedas navegar manualmente por Resumen, Dinero, periodos y proyecciones. Presiona `Ctrl+C` para cerrar el servidor al terminar.

La demostración:

- crea ingresos y gastos para Diario, Semanal, Quincenal, Mensual, Trimestral, Semestral y Anual;
- conserva cada periodo creado y crea servicios, personas y citas asociadas;
- usa el botón "Personalizar período": rango exacto para Diario/Quincenal/Semestral, ciclo anclado para Semanal/Trimestral y calendario para Mensual/Anual;
- registra una cita realizada por periodo con pago completo inmediato, sin abonos;
- conserva simultáneamente los ingresos manuales y los cobros originados por citas;
- muestra Agenda: servicios, personas y citas realizadas;
- muestra fuentes de ingreso y la calculadora de fórmulas;
- muestra apartados y aportes reales;
- muestra respaldo/exportación e historial;
- abre el cierre financiero y confirma "Cerrar período seleccionado" en cada periodo;
- muestra el periodo cerrado en Historial antes de continuar;
- configura diezmo al 10%;
- muestra Resumen, Dinero, periodos y proyecciones;
- deja el navegador abierto al terminar para exploración manual.
