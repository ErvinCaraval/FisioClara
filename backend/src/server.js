import http from "node:http";
import { cargarConfiguracion } from "./config.js";
import { crearBaseDatos } from "../../database/src/postgres.js";
import { crearSolicitudManejador } from "./router.js";
import { crearAutenticacionGoogle } from "./auth/google.js";

export function inicioServidor(overrides = {}) {
  return (async () => {
    const configuracion = cargarConfiguracion(overrides);
    const db = await crearBaseDatos(configuracion.databaseUrl, {
      schema: configuracion.databaseSchema,
      dropSchemaOnClose: configuracion.dropSchemaOnClose
    });
    const autenticacion = crearAutenticacionGoogle(configuracion, db);
    const manejador = crearSolicitudManejador({ db, config: configuracion, auth: autenticacion });
    const servidor = http.createServer(manejador);

    await new Promise((resolver, rechazar) => {
      servidor.once("error", rechazar);
      servidor.listen(configuracion.port, configuracion.host, resolver);
    }).catch(async (error) => {
      await db.close();
      throw error;
    });

    const direccion = servidor.address();
    const actualPort = typeof direccion === "object" && direccion ? direccion.port : configuracion.port;
    return {
      server: servidor,
      db,
      config: { ...configuracion, port: actualPort },
      url: `http://${configuracion.host}:${actualPort}`,
      close: async () => {
        await new Promise((resolver, rechazar) => {
          servidor.close((error) => error ? rechazar(error) : resolver());
        });
        await db.close();
      }
    };
  })();
}

const esPuntoEntrada =
  typeof process !== "undefined" &&
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (esPuntoEntrada) {
  inicioServidor()
    .then((aplicacion) => {
      console.log(`FisioClara listo en ${aplicacion.url}`);
      console.log("Base de datos: PostgreSQL");
      console.log(`Frontend: ${aplicacion.config.staticDir}`);

      const shutdown = async () => {
        await aplicacion.close();
        process.exit(0);
      };
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    })
    .catch((error) => {
      console.error("No se pudo iniciar el servidor:", error);
      process.exit(1);
    });
}
