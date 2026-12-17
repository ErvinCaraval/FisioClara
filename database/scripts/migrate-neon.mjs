import { crearBaseDatos } from "../src/postgres.js";

/**
 * Aplica todas las migraciones pendientes en el esquema principal y en los esquemas de usuarios activos.
 * @returns {Promise<void>}
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const migrationDatabaseUrl =
    process.env.DATABASE_MIGRATIONS_URL || process.env.DATABASE_URL_UNPOOLED || databaseUrl;
  const schema = process.env.PG_SCHEMA || "public";

  const db = await crearBaseDatos(databaseUrl, { migrationDatabaseUrl, schema });
  try {
    const usuarios = await db.listGoogleUsers();
    let tenantsMigrados = 0;
    for (const usuario of usuarios) {
      if (usuario.status === "activo" && usuario.id > 1) {
        await db.ensureUserState(usuario.id);
        tenantsMigrados += 1;
      }
    }
    console.log(`Migraciones sincronizadas en esquema "${schema}" y ${tenantsMigrados} tenant(s) activo(s).`);
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("Error al sincronizar migraciones:", error);
  process.exitCode = 1;
});
