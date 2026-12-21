import { randomUUID } from "node:crypto";
import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
validarEntornoQa(databaseUrl, process.env.DATABASE_MIGRATIONS_URL || databaseUrl);

const aplicacion = await inicioServidor({
  host: "127.0.0.1",
  port: 4184,
  databaseUrl,
  migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
  schema: `qa_e2e_${randomUUID().replaceAll("-", "")}`,
  dropSchemaOnClose: true,
  authRequired: false,
  httpsKeyFile: "",
  httpsCertFile: ""
});

console.log(`QA E2E server ready at ${aplicacion.url}`);

let closing;
const cerrar = () => {
  if (!closing) closing = aplicacion.close();
  return closing;
};
process.on("SIGINT", () => void cerrar());
process.on("SIGTERM", () => void cerrar());
