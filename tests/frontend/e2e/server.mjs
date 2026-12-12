import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { inicioServidor } from "../../../backend/src/server.js";

const directorio = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(directorio, "../../..");
const aplicacion = await inicioServidor({
  host: "127.0.0.1",
  port: 4174,
  schema: `e2e_${randomUUID().replaceAll("-", "")}`,
  dropSchemaOnClose: true,
  authRequired: false,
  httpsKeyFile: "",
  httpsCertFile: "",
  staticDir: path.join(repositoryRoot, "frontend", "dist")
});
console.log(`Playwright test server ready at ${aplicacion.url}`);

let shutdownPromise;
const shutdown = () => {
  if (!shutdownPromise) {
    shutdownPromise = aplicacion.close();
  }
  return shutdownPromise;
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
