# Esquema y migraciones de PostgreSQL

Las migraciones SQL en `database/migrations/` son la fuente de verdad para las modificaciones de una base existente. Los módulos en `database/schema/` representan el esquema base utilizado para iniciar bases nuevas y para el arranque inicial de la aplicación.

`database/schema.sql` no se escribe manualmente. Se genera con PostgreSQL 17 mediante `pg_dump --schema-only` después de aplicar el esquema base y todas las migraciones en una base Docker vacía.

## Generar el esquema

Desde la raíz:

```sh
npm --prefix database run schema:generate
```

La generación levanta un contenedor PostgreSQL 17 temporal, aplica los módulos base y las migraciones dentro de transacciones, ejecuta `pg_dump --schema-only --no-owner --no-privileges --no-comments --schema=public` y reemplaza `database/schema.sql`.

El contenedor temporal se elimina aunque la generación falle. No se debe usar una base de datos real.

## Verificar el esquema

```sh
npm --prefix database run schema:check
```

El comando falla si `database/schema.sql` difiere del resultado generado por PostgreSQL 17.

GitHub Actions ejecuta esta comprobación en pull requests y en cambios a `main`.

## Neon

La política del proyecto se mantiene en `database/neon.ts` y el contexto local en `database/.neon`. Usa estos comandos desde la raíz; `neon:deploy` aplica la política al branch seleccionado y no ejecuta migraciones SQL:

```sh
npm --prefix database run neon:status
npm --prefix database run neon:plan
npm --prefix database run neon:deploy
npm --prefix database run migrate:neon
```

`migrate:neon` sincroniza de forma no destructiva todas las migraciones pendientes tanto en el esquema `public` como en los esquemas tenant activos configurados para los usuarios registrados.

El backend aplica las migraciones pendientes al iniciar. Para Neon, configura `DATABASE_URL_UNPOOLED` con la conexión directa; prueba cada migración en una rama derivada de producción antes de desplegarla en el branch de producción.

## Crear una migración

No modifiques migraciones que ya hayan sido aplicadas. Crea un archivo nuevo con el siguiente formato:

```text
database/migrations/YYYYMMDD_descripcion.sql
```

Suma la nueva versión al arreglo `migrationVersions` de `database/src/migrations.js`. Envuelve SQL incompatible con otras transacciones en el patrón existente y verifica que pueda ejecutarse contra una base vacía.

Después de crear la migración:

1. Ejecuta `npm --prefix database run schema:generate`.
2. Revisa el cambio generado en `database/schema.sql`.
3. Ejecuta `npm --prefix database test`.
4. Confirma que `npm --prefix database run schema:check` termina correctamente.

## Fórmulas de gastos y proyecciones

Los gastos calculados con fórmula guardan una instantánea versionada (`calculo_formula`) junto al importe. El backend acepta suma, resta, multiplicación, división, paréntesis y `porcentaje(base, tasa)`, y vuelve a comprobar que el resultado redondeado a pesos coincide con el importe antes de persistirlo; no se ejecuta código de usuario. La columna JSONB es opcional, por lo que los gastos manuales existentes no requieren cambios.

Las proyecciones se calculan bajo demanda mediante regresión lineal supervisada sobre ingresos y gastos diarios de los períodos cerrados del usuario autenticado. No se persisten entrenamientos ni se envían datos financieros a servicios externos; la respuesta incluye la cantidad de períodos usada, intervalos orientativos y un nivel de confianza para contextualizar la estimación.
