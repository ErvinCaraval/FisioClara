import pg from "pg";
import { cargarEsquemaSql } from "./schema-loader.js";
import { ejecutarMigrations } from "./migrations.js";
import { construirLimpioEstado } from "./state/defaults.js";
import { leerEstadoInstantanea } from "./state/read.js";
import { escribirEstadoInternal } from "./state/write.js";

export { construirLimpioEstado, construirLimpioEstado as buildCleanState, obtenerHoyISO, obtenerHoyISO as getTodayISO } from "./state/defaults.js";

const { Pool } = pg;

function verificarEsquemaNombre(esquema) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(esquema)) {
    throw new Error("El nombre del esquema PostgreSQL contiene caracteres no permitidos.");
  }
}

export async function crearBaseDatos(baseDatosUrl, {
  schema: esquema = "public",
  dropSchemaOnClose: dropEsquemaAlCerrar = false
} = {}) {
  if (!baseDatosUrl) {
    throw new Error("Falta DATABASE_URL. Configura la conexión PostgreSQL en database/.env.");
  }
  verificarEsquemaNombre(esquema);

  const bootstrap = new Pool({ connectionString: baseDatosUrl, max: 1 });
  try {
    if (esquema !== "public") {
      await bootstrap.query(`CREATE SCHEMA IF NOT EXISTS "${esquema}"`);
    }
  } finally {
    await bootstrap.end();
  }

  const grupoConexiones = new Pool({
    connectionString: baseDatosUrl,
    max: 10,
    ...(esquema === "public" ? {} : { options: `-c search_path=${esquema}` })
  });

  try {
    await grupoConexiones.query(await cargarEsquemaSql());
    await ejecutarMigrations(grupoConexiones);
    await ensureInitialized();
  } catch (error) {
    await grupoConexiones.end();
    if (dropEsquemaAlCerrar && esquema !== "public") {
      const limpieza = new Pool({ connectionString: baseDatosUrl, max: 1 });
      await limpieza.query(`DROP SCHEMA IF EXISTS "${esquema}" CASCADE`);
      await limpieza.end();
    }
    throw error;
  }

  async function ensureInitialized() {
    const resultado = await grupoConexiones.query("SELECT revision FROM app_state_meta WHERE id = 1");
    if (resultado.rowCount) return;
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      const initialized = await cliente.query(
        "INSERT INTO app_state_meta (id, revision, updated_at) VALUES (1, 1, NOW()) ON CONFLICT (id) DO NOTHING RETURNING id"
      );
      if (initialized.rowCount) {
        await escribirEstadoInternal(cliente, construirLimpioEstado(), 1);
      }
      await cliente.query("COMMIT");
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function leerEstado() {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const instantanea = await leerEstadoInstantanea(cliente);
      await cliente.query("COMMIT");
      return instantanea;
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function escribirEstado(estado, {
    expectedRevision: esperadoRevision = null,
    verifyState: verifyEstado = null
  } = {}) {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      const actualResultado = await cliente.query(
        "SELECT revision FROM app_state_meta WHERE id = 1 FOR UPDATE"
      );
      const actualRevision = Number(actualResultado.rows[0]?.revision);
      if (!actualRevision) throw new Error("PostgreSQL no tiene inicializado el estado.");
      if (esperadoRevision !== null && Number(esperadoRevision) !== actualRevision) {
        const conflicto = new Error(
          `Conflicto de versión: el servidor tiene la revisión ${actualRevision} y enviaste ${esperadoRevision}.`
        );
        conflicto.statusCode = 409;
        conflicto.currentRevision = actualRevision;
        throw conflicto;
      }
      const siguienteRevision = actualRevision + 1;
      const actualizadoEn = await escribirEstadoInternal(cliente, estado, siguienteRevision);
      const instantanea = await leerEstadoInstantanea(cliente);
      if (verifyEstado) verifyEstado(instantanea.state);
      await cliente.query("COMMIT");
      return { revision: siguienteRevision, updatedAt: actualizadoEn.toISOString(), state: instantanea.state };
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function cerrar() {
    await grupoConexiones.end();
    if (dropEsquemaAlCerrar && esquema !== "public") {
      const limpieza = new Pool({ connectionString: baseDatosUrl, max: 1 });
      await limpieza.query(`DROP SCHEMA IF EXISTS "${esquema}" CASCADE`);
      await limpieza.end();
    }
  }

  async function salud() {
    await grupoConexiones.query("SELECT 1");
    return true;
  }

  async function crearSesionAutenticacion({ tokenHash, csrfToken, email, name, expiresAt }) {
    await grupoConexiones.query("DELETE FROM sesiones_autenticacion WHERE expira_en <= NOW()");
    await grupoConexiones.query(
      `INSERT INTO sesiones_autenticacion (token_hash, csrf_token, correo, nombre, expira_en)
       VALUES ($1, $2, $3, $4, $5)`,
      [tokenHash, csrfToken, email, name, expiresAt]
    );
  }

  async function obtenerSesionAutenticacion(tokenHash) {
    const resultado = await grupoConexiones.query(
      `SELECT csrf_token, correo, nombre
       FROM sesiones_autenticacion
       WHERE token_hash = $1 AND expira_en > NOW()`,
      [tokenHash]
    );
    const fila = resultado.rows[0];
    return fila ? { csrfToken: fila.csrf_token, email: fila.correo, name: fila.nombre } : null;
  }

  async function eliminarSesionAutenticacion(tokenHash) {
    await grupoConexiones.query(
      "DELETE FROM sesiones_autenticacion WHERE token_hash = $1",
      [tokenHash]
    );
  }

  return {
    readState: leerEstado,
    writeState: escribirEstado,
    close: cerrar,
    health: salud,
    createAuthSession: crearSesionAutenticacion,
    getAuthSession: obtenerSesionAutenticacion,
    deleteAuthSession: eliminarSesionAutenticacion
  };
}
