import { readFileSync } from "node:fs";
import https from "node:https";
import http from "node:http";
import { cargarConfiguracion } from "./config.js";
import { crearBaseDatos } from "../../database/src/postgres.js";
import { crearSolicitudManejador } from "./router.js";
import { crearAutenticacionGoogle } from "./auth/google.js";
import { crearProcesadorGastosRecurrentes } from "./finance/recurring-expenses.js";

/**
 * Arranca la aplicación HTTP/HTTPS y todos sus recursos externos locales.
 * @param {Object} overrides Configuración parcial usada por pruebas o por el iniciador.
 * @returns {Promise<{server: Object, db: Object, config: Object, url: string, close: Function}>}
 *   Recursos iniciados y función idempotente de cierre.
 * @throws {Error} Si falla la configuración, PostgreSQL, TLS o el puerto.
 * @sideeffect Abre PostgreSQL, crea un temporizador de recurrencias y escucha en un puerto.
 */
export function inicioServidor(overrides = {}) {
  return (async () => {
    const configuracion = cargarConfiguracion(overrides);
    const tlsOptions = configuracion.httpsKeyFile
      ? {
          key: readFileSync(configuracion.httpsKeyFile),
          cert: readFileSync(configuracion.httpsCertFile)
        }
      : null;
    const db = await crearBaseDatos(configuracion.databaseUrl, {
      migrationDatabaseUrl: configuracion.migrationDatabaseUrl,
      schema: configuracion.databaseSchema,
      dropSchemaOnClose: configuracion.dropSchemaOnClose
    });
    const procesarGastosRecurrentes = crearProcesadorGastosRecurrentes(db);
    const autenticacion = crearAutenticacionGoogle(configuracion, db);
    const manejador = crearSolicitudManejador({
      db,
      config: configuracion,
      auth: autenticacion,
      procesarGastosRecurrentes
    });
    let servidor;
    let temporizadorRecurrencias;

    try {
      if (configuracion.authRequired) {
        const usuarioInicial = await db.ensureAuthorizedGoogleUser(configuracion.allowedGoogleEmail);
        if (configuracion.allowedGoogleEmail && !usuarioInicial) {
          console.warn("El correo inicial ya pertenece a otro espacio de usuario; los datos existentes no se reasignaron automáticamente.");
        }
      }
      const procesarGastosDeTodosLosUsuarios = async () => {
        const usuarios = await db.listGoogleUsers();
        if (usuarios.length === 0) {
          await procesarGastosRecurrentes();
          return;
        }
        for (const usuario of usuarios) {
          if (usuario.status === "activo") {
            await procesarGastosRecurrentes(usuario.id);
          }
        }
      };
      await procesarGastosDeTodosLosUsuarios();
      servidor = tlsOptions
        ? https.createServer(tlsOptions, manejador)
        : http.createServer(manejador);
      await new Promise((resolver, rechazar) => {
        servidor.once("error", rechazar);
        servidor.listen(configuracion.port, configuracion.host, resolver);
      });
      temporizadorRecurrencias = setInterval(() => {
        procesarGastosDeTodosLosUsuarios().catch((error) =>
          console.error("No se pudieron procesar los gastos recurrentes:", error)
        );
      }, 60_000);
      temporizadorRecurrencias.unref?.();
    } catch (error) {
      clearInterval(temporizadorRecurrencias);
      await db.close();
      throw error;
    }

    const direccion = servidor.address();
    const actualPort = typeof direccion === "object" && direccion ? direccion.port : configuracion.port;
    return {
      server: servidor,
      db,
      config: { ...configuracion, port: actualPort },
      url: `${tlsOptions ? "https" : "http"}://${configuracion.host}:${actualPort}`,
      close: async () => {
        clearInterval(temporizadorRecurrencias);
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
      console.log(`FisioClara API lista en ${aplicacion.url}`);
      console.log("Base de datos: PostgreSQL");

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
