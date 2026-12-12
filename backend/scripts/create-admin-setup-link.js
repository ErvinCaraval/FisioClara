import { cargarConfiguracion } from "../src/config.js";
import { crearBaseDatos } from "../../database/src/postgres.js";

async function main() {
  const config = cargarConfiguracion();
  let callbackUrl;
  try {
    callbackUrl = new URL(config.googleRedirectUri);
  } catch {
    throw new Error("Configura GOOGLE_REDIRECT_URI con la URL HTTPS de retorno de Google.");
  }
  if (
    !config.googleClientId ||
    !config.googleClientSecret ||
    callbackUrl.protocol !== "https:" ||
    callbackUrl.pathname !== "/api/auth/google/callback"
  ) {
    throw new Error(
      "Configura GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y una GOOGLE_REDIRECT_URI HTTPS válida antes de generar el enlace."
    );
  }

  const db = await crearBaseDatos(config.databaseUrl, {
    migrationDatabaseUrl: config.migrationDatabaseUrl,
    schema: config.databaseSchema
  });
  try {
    const { token, expiresAt } = await db.createInitialAdminSetupLink();
    const setupUrl = new URL("/admin", callbackUrl.origin);
    setupUrl.hash = new URLSearchParams({ setup: token }).toString();
    console.log("Enlace de activación de un solo uso (válido por 24 horas):");
    console.log(setupUrl.href);
    console.log(`Vence: ${expiresAt.toISOString()}`);
    console.log("Compártelo directamente con la persona que será administradora.");
  } finally {
    await db.close();
  }
}

main().catch((error) => {
  console.error("No se pudo generar el enlace de administración:", error.message);
  process.exitCode = 1;
});
