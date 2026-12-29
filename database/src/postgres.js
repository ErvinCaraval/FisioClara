import { createHash, randomBytes } from "node:crypto";
import pg from "pg";
import { isDeepStrictEqual } from "node:util";
import {
  buscarPeriodoCerradoSuperpuesto,
  obtenerCitasEnPeriodosCerrados,
  periodoTieneIngresosOGastos
} from "../../shared/financial-periods.js";
import { cargarEsquemaSql } from "./schema-loader.js";
import { ejecutarMigrations } from "./migrations.js";
import { construirLimpioEstado, obtenerHoyISO } from "./state/defaults.js";
import { isoFecha } from "./state/mapping.js";
import { leerEstadoInstantanea } from "./state/read.js";
import {
  escribirEstadoInternal,
  escribirPersonalizacionPeriodoInternal
} from "./state/write.js";
import { encolarCambiosCitasCalendario } from "./state/calendar-sync.js";

function normalizarValorInmutable(valor) {
  if (valor === null || valor === undefined) return undefined;
  if (Array.isArray(valor)) return valor.map(normalizarValorInmutable);
  if (typeof valor === "object") {
    return Object.fromEntries(
      Object.entries(valor)
        .filter(([, contenido]) => contenido !== null && contenido !== undefined)
        .map(([clave, contenido]) => [clave, normalizarValorInmutable(contenido)])
    );
  }
  return valor;
}

function sonValoresInmutablesIguales(anterior, siguiente) {
  return isDeepStrictEqual(
    normalizarValorInmutable(anterior),
    normalizarValorInmutable(siguiente)
  );
}

function cambioSoloPersonalizacionPeriodo(estadoAnterior, estadoSiguiente) {
  const anteriorConfig = estadoAnterior.config || {};
  const siguienteConfig = estadoSiguiente.config || {};
  if (sonValoresInmutablesIguales(
    [
      anteriorConfig.selectorGlobal,
      anteriorConfig.periodCustomizationLock,
      anteriorConfig.periodCustomizationPrevious
    ],
    [
      siguienteConfig.selectorGlobal,
      siguienteConfig.periodCustomizationLock,
      siguienteConfig.periodCustomizationPrevious
    ]
  )) {
    return false;
  }

  function quitarPersonalizacionPeriodo(estado) {
    const { config = {}, ...resto } = estado;
    const {
      selectorGlobal,
      periodCustomizationLock,
      periodCustomizationPrevious,
      ...otraConfiguracion
    } = config;
    return { ...resto, config: otraConfiguracion };
  }

  return sonValoresInmutablesIguales(
    quitarPersonalizacionPeriodo(estadoAnterior),
    quitarPersonalizacionPeriodo(estadoSiguiente)
  );
}

export { construirLimpioEstado, construirLimpioEstado as buildCleanState, obtenerHoyISO, obtenerHoyISO as getTodayISO } from "./state/defaults.js";

const { Pool } = pg;

function verificarEsquemaNombre(esquema) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(esquema)) {
    throw new Error("El nombre del esquema PostgreSQL contiene caracteres no permitidos.");
  }
}

async function provisionarEsquema(grupoConexiones, esquema) {
  const cliente = await grupoConexiones.connect();
  let creado = false;
  try {
    await cliente.query("BEGIN");
    await cliente.query(
      "SELECT pg_advisory_xact_lock(hashtext($1))",
      [`fisioclara_schema_provision:${esquema}`]
    );
    const existente = await cliente.query(
      "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS schema_exists",
      [esquema]
    );
    if (!existente.rows[0].schema_exists) {
      await cliente.query(`CREATE SCHEMA "${esquema}"`);
      creado = true;
    }
    await cliente.query("COMMIT");
    return creado;
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}

function verificarCierresPeriodosInmutables(
  estadoAnterior,
  estadoSiguiente,
  periodosEliminables = new Set()
) {
  const periodosCerrados = new Map(
    (estadoAnterior.periodosFinancieros || [])
      .filter((periodo) => periodo.estado === "cerrado")
      .map((periodo) => [periodo.id, periodo])
  );
  const periodosSiguientes = new Map(
    (estadoSiguiente.periodosFinancieros || []).map((periodo) => [periodo.id, periodo])
  );
  const entregasAnteriores = new Map(
    (estadoAnterior.apartados || []).flatMap((apartado) => apartado.entregas || [])
      .map((entrega) => [entrega.id, entrega])
  );
  const entregasSiguientes = new Map(
    (estadoSiguiente.apartados || []).flatMap((apartado) => apartado.entregas || [])
      .map((entrega) => [entrega.id, entrega])
  );

  function verificarEntregasPeriodo(periodoId, permitirDesvincular) {
    for (const [entregaId, entrega] of entregasAnteriores) {
      if (entrega.periodoId !== periodoId) continue;
      const entregaSiguiente = entregasSiguientes.get(entregaId);
      const datosAnteriores = { ...entrega };
      const datosSiguientes = entregaSiguiente ? { ...entregaSiguiente } : null;
      delete datosAnteriores.periodoId;
      if (datosSiguientes) delete datosSiguientes.periodoId;
      const periodoValido = permitirDesvincular
        ? !entregaSiguiente?.periodoId
        : entregaSiguiente?.periodoId === periodoId;
      if (!entregaSiguiente || !periodoValido || !sonValoresInmutablesIguales(datosAnteriores, datosSiguientes)) {
        const error = new Error(
          permitirDesvincular
            ? "Al eliminar un período, sus aportes asociados deben conservarse y desvincularse."
            : "Un aporte perteneciente a un período cerrado no se puede modificar ni eliminar."
        );
        error.statusCode = 409;
        throw error;
      }
    }

    for (const entrega of entregasSiguientes.values()) {
      if (entrega.periodoId !== periodoId) continue;
      const entregaAnterior = entregasAnteriores.get(entrega.id);
      if (
        !entregaAnterior ||
        entregaAnterior.periodoId !== periodoId ||
        !sonValoresInmutablesIguales(entregaAnterior, entrega)
      ) {
        const error = new Error("No se pueden agregar ni reasignar aportes a un período cerrado.");
        error.statusCode = 409;
        throw error;
      }
    }
  }

  for (const [periodoId, periodo] of periodosCerrados) {
    const periodoSiguiente = periodosSiguientes.get(periodoId);
    if (!periodoSiguiente && periodosEliminables.has(periodoId)) {
      for (const clave of ["cobros", "otrosGastos"]) {
        if ((estadoSiguiente[clave] || []).some((movimiento) => movimiento.periodoId === periodoId)) {
          const error = new Error("No se pueden dejar movimientos asignados a un período eliminado.");
          error.statusCode = 409;
          throw error;
        }
      }
      verificarEntregasPeriodo(periodoId, true);
      continue;
    }
    if (!sonValoresInmutablesIguales(periodo, periodoSiguiente)) {
      const error = new Error("Un período cerrado no se puede modificar ni eliminar.");
      error.statusCode = 409;
      throw error;
    }
  }

  for (const clave of ["cobros", "otrosGastos"]) {
    const anteriores = new Map((estadoAnterior[clave] || []).map((movimiento) => [movimiento.id, movimiento]));
    const siguientes = new Map((estadoSiguiente[clave] || []).map((movimiento) => [movimiento.id, movimiento]));
    for (const [periodoId] of periodosCerrados) {
      if (periodosEliminables.has(periodoId) && !periodosSiguientes.has(periodoId)) continue;
      for (const movimiento of estadoAnterior[clave] || []) {
        if (movimiento.periodoId !== periodoId) continue;
        if (!sonValoresInmutablesIguales(movimiento, siguientes.get(movimiento.id))) {
          const error = new Error("Un movimiento perteneciente a un período cerrado no se puede modificar ni eliminar.");
          error.statusCode = 409;
          throw error;
        }
      }
      for (const movimiento of estadoSiguiente[clave] || []) {
        if (movimiento.periodoId !== periodoId) continue;
        if (!sonValoresInmutablesIguales(movimiento, anteriores.get(movimiento.id))) {
          const error = new Error("No se pueden agregar ni reasignar movimientos a un período cerrado.");
          error.statusCode = 409;
          throw error;
        }
      }
    }
  }

  for (const [periodoId] of periodosCerrados) {
    if (periodosEliminables.has(periodoId) && !periodosSiguientes.has(periodoId)) continue;
    verificarEntregasPeriodo(periodoId, false);
  }
}

async function verificarNuevosCierresPeriodosNoVacios(
  cliente,
  estado,
  periodosEliminables = new Set()
) {
  const periodosExistentes = await cliente.query(
    `SELECT id, estado, fecha_inicio::text AS inicio, fecha_fin::text AS fin
     FROM periodos_financieros`
  );
  const estadoPorPeriodo = new Map(
    periodosExistentes.rows.map((periodo) => [periodo.id, periodo.estado])
  );
  const periodosCerrados = new Map(
    periodosExistentes.rows
      .filter((periodo) => periodo.estado === "cerrado" && !periodosEliminables.has(periodo.id))
      .map((periodo) => [periodo.id, periodo])
  );
  for (const periodo of estado.periodosFinancieros || []) {
    if (periodo.estado === "cerrado") periodosCerrados.set(periodo.id, periodo);
  }
  for (const periodo of estado.periodosFinancieros || []) {
    if (
      periodo.estado !== "cerrado" ||
      estadoPorPeriodo.get(periodo.id) === "cerrado"
    ) continue;
    if (periodo.fin > obtenerHoyISO()) {
      const error = new Error(
        `No se puede cerrar el período antes de que termine el ${periodo.fin}.`
      );
      error.statusCode = 409;
      error.code = "FUTURE_FINANCIAL_PERIOD";
      throw error;
    }
    const periodoSuperpuesto = buscarPeriodoCerradoSuperpuesto(
      [...periodosCerrados.values()],
      periodo
    );
    if (periodoSuperpuesto) {
      const error = new Error(
        `No se puede cerrar este período porque se cruza con otro período cerrado (${periodoSuperpuesto.inicio} a ${periodoSuperpuesto.fin}).`
      );
      error.statusCode = 409;
      error.code = "OVERLAPPING_FINANCIAL_PERIOD";
      throw error;
    }
  }
  for (const periodo of estado.periodosFinancieros || []) {
    if (
      periodo.estado === "cerrado" &&
      estadoPorPeriodo.get(periodo.id) !== "cerrado" &&
      !periodoTieneIngresosOGastos(estado, periodo)
    ) {
      const error = new Error(
        "No se puede cerrar un período sin ingresos ni gastos. Registra al menos un ingreso o un gasto."
      );
      error.statusCode = 409;
      error.code = "EMPTY_FINANCIAL_PERIOD";
      throw error;
    }
  }
}

function verificarCitasFueraDePeriodosCerrados(estado, citasAnteriores = []) {
  const fechasAnteriores = new Map(
    citasAnteriores.map((cita) => [cita.id, cita.fecha])
  );
  const bloqueos = obtenerCitasEnPeriodosCerrados(
    estado.citas,
    estado.periodosFinancieros
  ).filter(({ cita }) => fechasAnteriores.get(cita.id) !== cita.fecha);
  if (!bloqueos.length) return;

  const { cita, periodo } = bloqueos[0];
  const error = new Error(
    `No se puede guardar la cita del ${cita.fecha}: pertenece al período financiero cerrado "${periodo.etiqueta}".`
  );
  error.statusCode = 409;
  error.code = "APPOINTMENT_IN_CLOSED_PERIOD";
  throw error;
}

async function eliminarEsquemasDePrueba(baseDatosUrl, esquemaBase) {
  const limpieza = new Pool({ connectionString: baseDatosUrl, max: 1 });
  try {
    const schemaHash = createHash("sha256").update(esquemaBase).digest("hex").slice(0, 16);
    const tenants = await limpieza.query(
      "SELECT schema_name FROM information_schema.schemata WHERE schema_name ~ $1",
      [`^fisioclara_usuario_[0-9]+_${schemaHash}$`]
    );
    for (const { schema_name: tenantSchema } of tenants.rows) {
      if (!/^fisioclara_usuario_[1-9]\d*_[a-f0-9]{16}$/.test(tenantSchema)) continue;
      await limpieza.query(`DROP SCHEMA IF EXISTS "${tenantSchema}" CASCADE`);
    }
    await limpieza.query(`DROP SCHEMA IF EXISTS "${esquemaBase}" CASCADE`);
  } finally {
    await limpieza.end();
  }
}

/**
 * Crea el adaptador PostgreSQL, aplica migraciones y retorna operaciones por tenant.
 * @param {string} baseDatosUrl URL de conexión de runtime.
 * @param {{migrationDatabaseUrl?: string, schema?: string, dropSchemaOnClose?: boolean, poolMax?: number}} opciones Roles y esquema.
 * @returns {Promise<Object>} Adaptador con operaciones de estado, usuarios y sesiones.
 * @throws {Error} Si falta conexión, el esquema es inválido o falla la inicialización.
 * @sideeffect Crea/escalona esquemas, ejecuta migraciones y abre pools.
 */
export async function crearBaseDatos(baseDatosUrl, {
  migrationDatabaseUrl = baseDatosUrl,
  schema: esquema = "public",
  dropSchemaOnClose: dropEsquemaAlCerrar = false,
  poolMax = 10
} = {}) {
  if (!baseDatosUrl) {
    throw new Error("Falta DATABASE_URL. Configura la conexión PostgreSQL en el archivo de entorno del proyecto.");
  }
  if (!migrationDatabaseUrl) {
    throw new Error("Falta DATABASE_MIGRATIONS_URL. Configura la conexión PostgreSQL para migraciones en el archivo de entorno del proyecto.");
  }
  verificarEsquemaNombre(esquema);

  const opcionesConexion = {
    max: Number.isSafeInteger(poolMax) && poolMax >= 1 ? poolMax : 10,
    ...(esquema === "public" ? {} : { options: `-c search_path=${esquema}` })
  };
  const grupoConexiones = new Pool({
    connectionString: baseDatosUrl,
    ...opcionesConexion
  });
  const grupoMigraciones = migrationDatabaseUrl === baseDatosUrl
    ? grupoConexiones
    : new Pool({
        connectionString: migrationDatabaseUrl,
        ...opcionesConexion,
        max: 1
      });
  const inicializacionesUsuarios = new Map();
  let esquemaProvisionado = false;
  const esquemaUsuario = (userId) => {
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw new Error("El identificador del usuario no es válido.");
    }
    if (userId === 1) return null;
    const schemaHash = createHash("sha256").update(esquema).digest("hex").slice(0, 16);
    return `fisioclara_usuario_${userId}_${schemaHash}`;
  };
  const usarEsquema = async (cliente, esquemaUsuarioActual) => {
    if (esquemaUsuarioActual) {
      await cliente.query(`SET LOCAL search_path TO "${esquemaUsuarioActual}"`);
    }
  };
  async function conClienteTenant(esquemaUsuarioActual, operacion) {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      await usarEsquema(cliente, esquemaUsuarioActual);
      const resultado = await operacion(cliente);
      await cliente.query("COMMIT");
      return resultado;
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function leerConexionGoogleCalendar(esquemaUsuarioActual = null) {
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const resultado = await cliente.query(
        `SELECT google_email, encrypted_refresh_token, scope, connected_at
         FROM google_calendar_connections
         WHERE id = 1`
      );
      return resultado.rows[0] || null;
    });
  }

  async function guardarConexionGoogleCalendar(esquemaUsuarioActual, conexion) {
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const existente = await cliente.query(
        "SELECT google_email FROM google_calendar_connections WHERE id = 1 FOR UPDATE"
      );
      if (
        existente.rowCount &&
        existente.rows[0].google_email.toLowerCase() !== conexion.googleEmail.toLowerCase()
      ) {
        await cliente.query("DELETE FROM google_calendar_sync_queue");
      }
      await cliente.query(
        `INSERT INTO google_calendar_connections
           (id, google_email, encrypted_refresh_token, scope)
         VALUES (1, $1, $2, $3)
         ON CONFLICT (id) DO UPDATE SET
           google_email = EXCLUDED.google_email,
           encrypted_refresh_token = EXCLUDED.encrypted_refresh_token,
           scope = EXCLUDED.scope,
           connected_at = NOW(),
           updated_at = NOW()`,
        [conexion.googleEmail, conexion.encryptedRefreshToken, conexion.scope]
      );
      return true;
    });
  }

  async function eliminarConexionGoogleCalendar(esquemaUsuarioActual = null) {
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const resultado = await cliente.query(
        `DELETE FROM google_calendar_connections
         WHERE id = 1
         RETURNING google_email, encrypted_refresh_token, scope, connected_at`
      );
      return resultado.rows[0] || null;
    });
  }

  async function obtenerEstadoGoogleCalendar(esquemaUsuarioActual = null) {
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const resultado = await cliente.query(
        `SELECT conexion.google_email AS "googleEmail",
                conexion.connected_at AS "connectedAt",
                (SELECT COUNT(*) FROM google_calendar_sync_queue
                 WHERE status IN ('pending', 'processing'))::integer AS "pendingCount",
                (SELECT COUNT(*) FROM google_calendar_sync_queue
                 WHERE status = 'failed')::integer AS "failedCount",
                (SELECT last_error FROM google_calendar_sync_queue
                 WHERE status = 'failed'
                 ORDER BY updated_at DESC
                 LIMIT 1) AS "lastError"
         FROM (SELECT 1) AS una_fila
         LEFT JOIN google_calendar_connections AS conexion ON conexion.id = 1`
      );
      const fila = resultado.rows[0];
      return {
        connected: Boolean(fila.googleEmail),
        googleEmail: fila.googleEmail || null,
        connectedAt: fila.connectedAt?.toISOString?.() || fila.connectedAt || null,
        pendingCount: Number(fila.pendingCount) || 0,
        failedCount: Number(fila.failedCount) || 0,
        lastError: fila.lastError || null
      };
    });
  }

  async function encolarCitasGoogleCalendar(esquemaUsuarioActual = null, estado) {
    return conClienteTenant(esquemaUsuarioActual, (cliente) =>
      encolarCambiosCitasCalendario(cliente, { ...estado, citas: [] }, estado)
    );
  }

  async function reintentarTrabajosGoogleCalendar(esquemaUsuarioActual = null) {
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const resultado = await cliente.query(
        `UPDATE google_calendar_sync_queue
         SET status = 'pending',
             next_attempt_at = NOW(),
             locked_until = NULL,
             last_error = NULL,
             updated_at = NOW()
         WHERE status = 'failed'`
      );
      return resultado.rowCount;
    });
  }

  async function reclamarTrabajosGoogleCalendar(esquemaUsuarioActual = null, limit = 10) {
    const maximo = Number.isSafeInteger(limit) ? Math.min(50, Math.max(1, limit)) : 10;
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const resultado = await cliente.query(
        `WITH seleccionados AS (
           SELECT appointment_id
           FROM google_calendar_sync_queue
           WHERE (
             status IN ('pending', 'failed')
             AND next_attempt_at <= NOW()
           ) OR (
             status = 'processing'
             AND locked_until <= NOW()
           )
           ORDER BY updated_at, appointment_id
           FOR UPDATE SKIP LOCKED
           LIMIT $1
         )
         UPDATE google_calendar_sync_queue AS trabajo
         SET status = 'processing',
             attempt_count = attempt_count + 1,
             locked_until = NOW() + INTERVAL '90 seconds',
             updated_at = NOW()
         FROM seleccionados
         WHERE trabajo.appointment_id = seleccionados.appointment_id
         RETURNING trabajo.appointment_id AS "appointmentId",
                   trabajo.google_event_id AS "googleEventId",
                   trabajo.operation,
                   trabajo.payload,
                   trabajo.generation,
                   trabajo.attempt_count AS "attemptCount"`,
        [maximo]
      );
      return resultado.rows;
    });
  }

  async function completarTrabajoGoogleCalendar(
    esquemaUsuarioActual = null,
    { appointmentId, generation, operation, googleEventId = null }
  ) {
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      if (operation === "delete") {
        const resultado = await cliente.query(
          `DELETE FROM google_calendar_sync_queue
           WHERE appointment_id = $1 AND generation = $2 AND status = 'processing'`,
          [appointmentId, generation]
        );
        return resultado.rowCount > 0;
      }
      const resultado = await cliente.query(
        `UPDATE google_calendar_sync_queue
         SET status = 'synced',
             google_event_id = COALESCE($3, google_event_id),
             attempt_count = 0,
             locked_until = NULL,
             last_error = NULL,
             next_attempt_at = NOW(),
             updated_at = NOW()
         WHERE appointment_id = $1 AND generation = $2 AND status = 'processing'`,
        [appointmentId, generation, googleEventId]
      );
      return resultado.rowCount > 0;
    });
  }

  async function fallarTrabajoGoogleCalendar(
    esquemaUsuarioActual = null,
    { appointmentId, generation, message, retryDelaySeconds = 60 }
  ) {
    const delay = Number.isSafeInteger(retryDelaySeconds)
      ? Math.min(21_600, Math.max(30, retryDelaySeconds))
      : 60;
    return conClienteTenant(esquemaUsuarioActual, async (cliente) => {
      const resultado = await cliente.query(
        `UPDATE google_calendar_sync_queue
         SET status = 'failed',
             locked_until = NULL,
             last_error = $3,
             next_attempt_at = NOW() + ($4 * INTERVAL '1 second'),
             updated_at = NOW()
         WHERE appointment_id = $1 AND generation = $2 AND status = 'processing'`,
        [appointmentId, generation, String(message).slice(0, 500), delay]
      );
      return resultado.rowCount > 0;
    });
  }

  try {
    if (esquema !== "public") {
      esquemaProvisionado = await provisionarEsquema(grupoMigraciones, esquema);
    }
    const schemaExists = await grupoMigraciones.query(
      "SELECT to_regclass('app_schema_migrations') IS NOT NULL AS initialized"
    );
    if (!schemaExists.rows[0].initialized) {
      await grupoMigraciones.query(await cargarEsquemaSql());
    }
    await ejecutarMigrations(grupoMigraciones);
    await concederPrivilegiosAplicacion(grupoMigraciones, grupoConexiones, esquema);
    await ensureInitialized();
  } catch (error) {
    await grupoConexiones.end();
    if (grupoMigraciones !== grupoConexiones) {
      await grupoMigraciones.end();
    }
    if (dropEsquemaAlCerrar && esquema !== "public" && esquemaProvisionado) {
      await eliminarEsquemasDePrueba(migrationDatabaseUrl, esquema);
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

  async function asegurarEstadoUsuario(userId) {
    const schema = esquemaUsuario(userId);
    if (!schema) return;
    if (inicializacionesUsuarios.has(userId)) {
      await inicializacionesUsuarios.get(userId);
      return;
    }

    const inicializacion = (async () => {
      await ejecutarMigrations(grupoMigraciones, { schema, initializeSchema: true });
      await concederPrivilegiosAplicacion(grupoMigraciones, grupoConexiones, schema);
      const cliente = await grupoConexiones.connect();
      try {
        await cliente.query("BEGIN");
        await usarEsquema(cliente, schema);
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
    })();

    inicializacionesUsuarios.set(userId, inicializacion);
    try {
      await inicializacion;
    } catch (error) {
      inicializacionesUsuarios.delete(userId);
      throw error;
    }
  }

  function verificarRolOnboarding(role) {
    if (!["usuario", "admin", "super_admin"].includes(role)) {
      throw new Error("El rol de onboarding no es válido.");
    }
  }

  async function leerOnboardingProgreso(userId, role) {
    verificarRolOnboarding(role);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw new Error("El identificador del usuario no es válido.");
    }
    const resultado = await grupoConexiones.query(
      `SELECT progress, revision, updated_at
       FROM onboarding_progress
       WHERE user_id = $1 AND role = $2`,
      [userId, role]
    );
    const fila = resultado.rows[0];
    return fila
      ? {
          progress: fila.progress,
          revision: fila.revision,
          updatedAt: fila.updated_at.toISOString()
        }
      : { progress: null, revision: 0, updatedAt: null };
  }

  async function escribirOnboardingProgreso(userId, role, progress, expectedRevision) {
    verificarRolOnboarding(role);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw new Error("El identificador del usuario no es válido.");
    }
    if (!progress || typeof progress !== "object" || Array.isArray(progress)) {
      throw new Error("El progreso de onboarding no es válido.");
    }
    if (
      expectedRevision !== null &&
      (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
    ) {
      throw new Error("La revisión esperada de onboarding no es válida.");
    }

    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      const existente = await cliente.query(
        `SELECT revision
         FROM onboarding_progress
         WHERE user_id = $1 AND role = $2
         FOR UPDATE`,
        [userId, role]
      );
      const actualRevision = existente.rows[0]?.revision ?? 0;
      const revisionCoincide = existente.rowCount
        ? expectedRevision === actualRevision
        : expectedRevision === null;
      if (!revisionCoincide) {
        const error = new Error("El progreso de onboarding cambió en otra pestaña o dispositivo.");
        error.statusCode = 409;
        error.currentRevision = actualRevision;
        throw error;
      }

      const resultado = existente.rowCount
        ? await cliente.query(
            `UPDATE onboarding_progress
             SET progress = $3::jsonb,
                 revision = revision + 1,
                 updated_at = NOW()
             WHERE user_id = $1 AND role = $2
             RETURNING progress, revision, updated_at`,
            [userId, role, JSON.stringify(progress)]
          )
        : await cliente.query(
            `INSERT INTO onboarding_progress (user_id, role, progress, revision, updated_at)
             VALUES ($1, $2, $3::jsonb, 1, NOW())
             RETURNING progress, revision, updated_at`,
            [userId, role, JSON.stringify(progress)]
          );
      await cliente.query("COMMIT");
      const fila = resultado.rows[0];
      return {
        progress: fila.progress,
        revision: fila.revision,
        updatedAt: fila.updated_at.toISOString()
      };
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function eliminarOnboardingProgreso(userId, role) {
    verificarRolOnboarding(role);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw new Error("El identificador del usuario no es válido.");
    }
    await grupoConexiones.query(
      "DELETE FROM onboarding_progress WHERE user_id = $1 AND role = $2",
      [userId, role]
    );
    return { progress: null, revision: 0, updatedAt: null };
  }

  async function leerEstado(esquemaUsuarioActual = null) {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      await usarEsquema(cliente, esquemaUsuarioActual);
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

  async function leerHistorialFinanciero(esquemaUsuarioActual, autorizarAntesDeLeer = null) {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query(
        autorizarAntesDeLeer
          ? "BEGIN"
          : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
      );
      if (autorizarAntesDeLeer) {
        const decision = await autorizarAntesDeLeer(cliente);
        if (decision === false || decision?.skipRead) {
          await cliente.query("COMMIT");
          return decision?.value ?? null;
        }
      }
      await usarEsquema(cliente, esquemaUsuarioActual);
      if (autorizarAntesDeLeer) {
        await cliente.query("SELECT revision FROM app_state_meta WHERE id = 1 FOR SHARE");
      }
      const periodos = await cliente.query(
        `SELECT id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en
         FROM periodos_financieros
         WHERE estado = 'cerrado'
         ORDER BY fecha_inicio DESC, id`
      );
      const idsPeriodos = periodos.rows.map((periodo) => periodo.id);
      const estado = {
        periodosFinancieros: periodos.rows.map((periodo) => ({
          id: periodo.id,
          opcion: periodo.opcion,
          etiqueta: periodo.etiqueta,
          inicio: isoFecha(periodo.fecha_inicio),
          fin: isoFecha(periodo.fecha_fin),
          estado: periodo.estado,
          cerradoEn: periodo.cerrado_en?.toISOString() || null
        })),
        cobros: [],
        otrosGastos: [],
        apartados: []
      };

      if (idsPeriodos.length) {
        const cobros = await cliente.query(
          `SELECT id, periodo_id, fecha, monto, medio, pagador, nota
           FROM cobros
           WHERE periodo_id = ANY($1::text[])
           ORDER BY sort_order`,
          [idsPeriodos]
        );
        const gastos = await cliente.query(
          `SELECT gasto.id, gasto.periodo_id, gasto.frecuencia, gasto.fecha_ocurrencia,
                  gasto.fecha_pago, gasto.estado_pago, gasto.valor, gasto.nota,
                  categoria.nombre AS categoria_nombre, categoria.tipo AS categoria_tipo
           FROM otros_gastos AS gasto
           JOIN categorias_gastos AS categoria ON categoria.id = gasto.categoria_id
           WHERE gasto.periodo_id = ANY($1::text[])
           ORDER BY gasto.sort_order`,
          [idsPeriodos]
        );
        const apartados = await cliente.query(
          `SELECT apartado.id, apartado.nombre, apartado.sort_order
           FROM apartados AS apartado
           WHERE apartado.id = 'apa_diezmo'
              OR lower(trim(apartado.nombre)) = 'diezmo'
              OR EXISTS (
                SELECT 1
                FROM entregas_apartado AS entrega
                WHERE entrega.apartado_id = apartado.id
                  AND (
                    entrega.periodo_id = ANY($1::text[])
                    OR (
                      entrega.periodo_id IS NULL
                      AND EXISTS (
                        SELECT 1 FROM periodos_financieros AS periodo
                        WHERE periodo.estado = 'cerrado'
                          AND entrega.fecha BETWEEN periodo.fecha_inicio AND periodo.fecha_fin
                      )
                    )
                  )
              )
           ORDER BY apartado.sort_order`,
          [idsPeriodos]
        );
        const deducciones = await cliente.query(
          `SELECT deduccion.apartado_id, deduccion.inicio, deduccion.fin, deduccion.monto,
                  deduccion.sort_order
           FROM deducciones_apartado AS deduccion
           JOIN apartados AS apartado ON apartado.id = deduccion.apartado_id
           WHERE (apartado.id = 'apa_diezmo' OR lower(trim(apartado.nombre)) = 'diezmo')
             AND EXISTS (
               SELECT 1 FROM periodos_financieros AS periodo
               WHERE periodo.estado = 'cerrado'
                 AND deduccion.inicio >= periodo.fecha_inicio
                 AND deduccion.fin <= periodo.fecha_fin
             )
           ORDER BY deduccion.apartado_id, deduccion.sort_order`
        );
        const entregas = await cliente.query(
          `SELECT entrega.id, entrega.apartado_id, entrega.fecha, entrega.monto,
                  entrega.periodo_id, entrega.nombre_regla_snapshot, entrega.sort_order
           FROM entregas_apartado AS entrega
           WHERE entrega.periodo_id = ANY($1::text[])
              OR (
                entrega.periodo_id IS NULL
                AND EXISTS (
                  SELECT 1 FROM periodos_financieros AS periodo
                  WHERE periodo.estado = 'cerrado'
                    AND entrega.fecha BETWEEN periodo.fecha_inicio AND periodo.fecha_fin
                )
              )
           ORDER BY entrega.apartado_id, entrega.sort_order`,
          [idsPeriodos]
        );
        const deduccionesPorApartado = new Map();
        for (const deduccion of deducciones.rows) {
          const filas = deduccionesPorApartado.get(deduccion.apartado_id) || [];
          filas.push({
            inicio: isoFecha(deduccion.inicio),
            fin: isoFecha(deduccion.fin),
            monto: Number(deduccion.monto)
          });
          deduccionesPorApartado.set(deduccion.apartado_id, filas);
        }
        const entregasPorApartado = new Map();
        for (const entrega of entregas.rows) {
          const filas = entregasPorApartado.get(entrega.apartado_id) || [];
          filas.push({
            id: entrega.id,
            fecha: isoFecha(entrega.fecha),
            monto: Number(entrega.monto),
            ...(entrega.periodo_id ? { periodoId: entrega.periodo_id } : {}),
            nombreRegla: entrega.nombre_regla_snapshot
          });
          entregasPorApartado.set(entrega.apartado_id, filas);
        }

        estado.cobros = cobros.rows.map((pago) => ({
          id: pago.id,
          periodoId: pago.periodo_id,
          fecha: isoFecha(pago.fecha),
          monto: Number(pago.monto),
          medio: pago.medio,
          pagador: pago.pagador,
          nota: pago.nota,
          esDevolucion: Number(pago.monto) < 0
        }));
        estado.otrosGastos = gastos.rows.map((gasto) => ({
          id: gasto.id,
          periodoId: gasto.periodo_id,
          frecuencia: gasto.frecuencia,
          categoria: gasto.categoria_nombre,
          tipo: gasto.categoria_tipo,
          fecha: isoFecha(gasto.fecha_ocurrencia),
          fechaOcurrencia: isoFecha(gasto.fecha_ocurrencia),
          ...(gasto.fecha_pago ? { fechaPago: isoFecha(gasto.fecha_pago) } : {}),
          estadoPago: gasto.estado_pago,
          valor: Number(gasto.valor),
          nota: gasto.nota
        }));
        estado.apartados = apartados.rows.map((apartado) => ({
          id: apartado.id,
          nombre: apartado.nombre,
          deducciones: deduccionesPorApartado.get(apartado.id) || [],
          entregas: entregasPorApartado.get(apartado.id) || []
        }));
      }

      await cliente.query("COMMIT");
      return estado;
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function leerHistorialFinancieroAdmin(adminId, userId) {
    if (!Number.isSafeInteger(adminId) || adminId < 1 || !Number.isSafeInteger(userId) || userId < 1) {
      const error = new Error("Los usuarios indicados no son válidos.");
      error.statusCode = 400;
      throw error;
    }

    const schema = esquemaUsuario(userId);
    const emptyHistory = {
      periodosFinancieros: [],
      cobros: [],
      otrosGastos: [],
      apartados: []
    };
    const history = await leerHistorialFinanciero(schema, async (cliente) => {
      await cliente.query(
        "SELECT pg_advisory_xact_lock(hashtext($1))",
        ["fisioclara_admin_user_access"]
      );
      const admin = await cliente.query(
        "SELECT 1 FROM usuarios WHERE id = $1 AND rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' FOR UPDATE",
        [adminId]
      );
      if (!admin.rowCount) {
        const error = new Error("Se requiere una cuenta de administrador activa.");
        error.statusCode = 403;
        throw error;
      }
      const target = await cliente.query(
        "SELECT estado_acceso FROM usuarios WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (!target.rowCount) {
        const error = new Error("No se encontró el usuario solicitado.");
        error.statusCode = 404;
        throw error;
      }
      if (target.rows[0].estado_acceso === "pendiente") {
        return { skipRead: true, value: null };
      }
      await cliente.query(
        `INSERT INTO auditoria_accesos_admin (admin_usuario_id, usuario_objetivo_id, accion)
         VALUES ($1, $2, 'consultar_datos')`,
        [adminId, userId]
      );
      if (schema) {
        const existe = await cliente.query(
          "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS schema_exists",
          [schema]
        );
        if (!existe.rows[0].schema_exists) {
          return { skipRead: true, value: emptyHistory };
        }
      }
      return true;
    });
    return history
      ? { hasData: true, state: history }
      : { hasData: false, state: null };
  }

  async function escribirEstado(estado, {
    expectedRevision: esperadoRevision = null,
    verifyState: verifyEstado = null,
    protectClosedPeriods: protegerPeriodosCerrados = false,
    syncCalendarAppointments: sincronizarCitasCalendario = false,
    allowClosedPeriodDeletion: periodosEliminables = []
  } = {}, esquemaUsuarioActual = null) {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      await usarEsquema(cliente, esquemaUsuarioActual);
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
      await verificarNuevosCierresPeriodosNoVacios(
        cliente,
        estado,
        new Set(periodosEliminables)
      );
      let instantaneaAnterior = null;
      if (protegerPeriodosCerrados || sincronizarCitasCalendario) {
        instantaneaAnterior = await leerEstadoInstantanea(cliente);
      }
      if (protegerPeriodosCerrados) {
        verificarCierresPeriodosInmutables(
          instantaneaAnterior.state,
          estado,
          new Set(periodosEliminables)
        );
      }
      const citasAnteriores = instantaneaAnterior?.state.citas ||
        (await cliente.query("SELECT id, fecha::text AS fecha FROM citas")).rows;
      verificarCitasFueraDePeriodosCerrados(estado, citasAnteriores);
      const siguienteRevision = actualRevision + 1;
      if (
        instantaneaAnterior &&
        cambioSoloPersonalizacionPeriodo(instantaneaAnterior.state, estado)
      ) {
        const estadoActualizado = {
          ...instantaneaAnterior.state,
          config: {
            ...instantaneaAnterior.state.config,
            selectorGlobal: estado.config.selectorGlobal,
            periodCustomizationLock: estado.config.periodCustomizationLock || null,
            periodCustomizationPrevious: estado.config.periodCustomizationPrevious || null
          }
        };
        const actualizadoEn = await escribirPersonalizacionPeriodoInternal(
          cliente,
          estadoActualizado,
          siguienteRevision
        );
        if (verifyEstado) verifyEstado(estadoActualizado);
        await cliente.query("COMMIT");
        return {
          revision: siguienteRevision,
          updatedAt: actualizadoEn.toISOString(),
          state: estadoActualizado,
          periodConfigurationOnly: true
        };
      }
      const actualizadoEn = await escribirEstadoInternal(cliente, estado, siguienteRevision);
      const calendarSyncQueued = sincronizarCitasCalendario
        ? await encolarCambiosCitasCalendario(
            cliente,
            instantaneaAnterior.state,
            estado
          )
        : 0;
      const instantanea = await leerEstadoInstantanea(cliente);
      if (verifyEstado) verifyEstado(instantanea.state);
      await cliente.query("COMMIT");
      return {
        revision: siguienteRevision,
        updatedAt: actualizadoEn.toISOString(),
        state: instantanea.state,
        ...(calendarSyncQueued > 0 ? { calendarSyncQueued } : {})
      };
    } catch (error) {
      await cliente.query("ROLLBACK");
      if (
        error.code === "23P01" &&
        error.constraint === "ex_periodos_financieros_no_overlap_closed"
      ) {
        const conflicto = new Error(
          "No se puede cerrar este período porque sus fechas se cruzan con otro período ya cerrado."
        );
        conflicto.statusCode = 409;
        conflicto.code = "OVERLAPPING_FINANCIAL_PERIOD";
        throw conflicto;
      }
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function cerrar() {
    await grupoConexiones.end();
    if (grupoMigraciones !== grupoConexiones) {
      await grupoMigraciones.end();
    }
    if (dropEsquemaAlCerrar && esquema !== "public" && esquemaProvisionado) {
      await eliminarEsquemasDePrueba(migrationDatabaseUrl, esquema);
    }
  }

  async function salud() {
    await grupoConexiones.query("SELECT 1");
    return true;
  }

  async function listarActividadUsuario(esquemaUsuarioActual, { page, pageSize, search }) {
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 10_000 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100 ||
      typeof search !== "string" ||
      search.length > 120
    ) {
      throw new Error("Los filtros del historial de actividad no son válidos.");
    }

    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      await usarEsquema(cliente, esquemaUsuarioActual);
      const termino = search.trim();
      const condicion = termino
        ? `WHERE strpos(
             lower(concat_ws(' ', usuario, accion, detalle, anterior, nuevo)),
             lower($1)
           ) > 0`
        : "";
      const parametros = termino ? [termino] : [];
      const total = await cliente.query(
        `SELECT COUNT(*)::INTEGER AS total FROM auditoria ${condicion}`,
        parametros
      );
      const desplazamiento = (page - 1) * pageSize;
      const parametrosPagina = termino
        ? [termino, pageSize, desplazamiento]
        : [pageSize, desplazamiento];
      const registros = await cliente.query(
        `SELECT id, fecha_hora AS "dateTime", usuario AS "user",
                accion AS action, detalle AS detail, anterior AS previous,
                nuevo AS next
         FROM auditoria
         ${condicion}
         ORDER BY sort_order ASC
         LIMIT $${parametrosPagina.length - 1}
         OFFSET $${parametrosPagina.length}`,
        parametrosPagina
      );
      await cliente.query("COMMIT");
      return {
        entries: registros.rows,
        total: total.rows[0].total,
        page,
        pageSize
      };
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  function errorEnlaceAdminInicial() {
    const error = new Error("El enlace de activación ya venció, fue usado o dejó de ser válido.");
    error.statusCode = 409;
    error.code = "ADMIN_SETUP_LINK_INVALID";
    return error;
  }

  async function crearEnlaceAdminInicial() {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["fisioclara_admin_setup"]);
      const administradorActivo = await cliente.query(
        "SELECT 1 FROM usuarios WHERE rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' LIMIT 1"
      );
      if (administradorActivo.rowCount) {
        const error = new Error("Ya existe un administrador activo; no se necesita un enlace inicial.");
        error.statusCode = 409;
        throw error;
      }
      await cliente.query(
        `INSERT INTO enlaces_configuracion_admin (id, token_hash, expira_en, consumido_en)
         VALUES (1, $1, $2, NULL)
         ON CONFLICT (id) DO UPDATE
         SET token_hash = EXCLUDED.token_hash,
             expira_en = EXCLUDED.expira_en,
             consumido_en = NULL,
             consumido_por_usuario_id = NULL`,
        [tokenHash, expiresAt]
      );
      await cliente.query("COMMIT");
      return { token, expiresAt };
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function validarEnlaceAdminInicial(tokenHash) {
    if (typeof tokenHash !== "string" || !/^[a-f0-9]{64}$/.test(tokenHash)) return false;
    const resultado = await grupoConexiones.query(
      `SELECT 1 FROM enlaces_configuracion_admin
      WHERE id = 1 AND token_hash = $1 AND expira_en > NOW()
        AND consumido_en IS NULL AND consumido_por_usuario_id IS NULL`,
      [tokenHash]
    );
    return Boolean(resultado.rowCount);
  }

  async function consumirEnlaceAdminInicial(cliente, tokenHash, usuarioIdConsumidor) {
    const resultado = await cliente.query(
      `UPDATE enlaces_configuracion_admin
       SET consumido_en = NOW(),
           consumido_por_usuario_id = $2
      WHERE id = 1 AND token_hash = $1 AND expira_en > NOW()
        AND consumido_en IS NULL AND consumido_por_usuario_id IS NULL
       RETURNING id`,
      [tokenHash, usuarioIdConsumidor]
    );
    if (!resultado.rowCount) throw errorEnlaceAdminInicial();
  }

  async function invalidarEnlaceAdminInicial(cliente, usuarioIdConsumidor) {
    await cliente.query(
      `UPDATE enlaces_configuracion_admin
       SET consumido_en = NOW(),
           consumido_por_usuario_id = $1
       WHERE id = 1 AND consumido_en IS NULL AND consumido_por_usuario_id IS NULL`,
      [usuarioIdConsumidor]
    );
  }

  async function finalizarConfiguracionAdminInicial(cliente, tokenHash, usuarioIdConsumidor) {
    if (tokenHash) {
      await consumirEnlaceAdminInicial(cliente, tokenHash, usuarioIdConsumidor);
      return;
    }
    await invalidarEnlaceAdminInicial(cliente, usuarioIdConsumidor);
  }

  async function buscarOCrearUsuarioGoogle({
    googleSub,
    email,
    name,
    adminSetupTokenHash = null,
    initialAdminEmail = ""
  }) {
    if (typeof googleSub !== "string" || !googleSub.trim()) {
      throw new Error("Google no devolvió un identificador de cuenta válido.");
    }
    const correo = typeof email === "string" ? email.trim().toLowerCase() : "";
    const nombre = typeof name === "string" && name.trim() ? name.trim() : correo;
    const correoAdminInicial = typeof initialAdminEmail === "string"
      ? initialAdminEmail.trim().toLowerCase()
      : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      throw new Error("Google no devolvió un correo válido.");
    }

    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      const locks = [`fisioclara_google_sub:${googleSub}`, `fisioclara_google_email:${correo}`].sort();
      for (const lock of locks) {
        await cliente.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lock]);
      }
      let activarAdminInicial = false;
      if (adminSetupTokenHash !== null) {
        if (typeof adminSetupTokenHash !== "string" || !/^[a-f0-9]{64}$/.test(adminSetupTokenHash)) {
          throw errorEnlaceAdminInicial();
        }
        await cliente.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["fisioclara_admin_setup"]);
        const enlace = await cliente.query(
          `SELECT 1 FROM enlaces_configuracion_admin
           WHERE id = 1 AND token_hash = $1 AND expira_en > NOW()
             AND consumido_en IS NULL AND consumido_por_usuario_id IS NULL
           FOR UPDATE`,
          [adminSetupTokenHash]
        );
        if (!enlace.rowCount) throw errorEnlaceAdminInicial();
        const administradorActivo = await cliente.query(
          "SELECT 1 FROM usuarios WHERE rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' LIMIT 1"
        );
        if (administradorActivo.rowCount) throw errorEnlaceAdminInicial();
        activarAdminInicial = true;
      } else if (correoAdminInicial && correo === correoAdminInicial) {
        await cliente.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["fisioclara_admin_setup"]);
        const administradorActivo = await cliente.query(
          "SELECT 1 FROM usuarios WHERE rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' LIMIT 1"
        );
        activarAdminInicial = !administradorActivo.rowCount;
      }
      const existentePorIdentidad = await cliente.query(
        `SELECT id, correo_google AS email, nombre AS name, google_sub AS "googleSub"
         FROM usuarios
         WHERE google_sub = $1
         FOR UPDATE`,
        [googleSub]
      );
      if (existentePorIdentidad.rowCount) {
        const usuario = await cliente.query(
          `UPDATE usuarios
           SET correo_google = $2,
               nombre = $3,
               rol = CASE WHEN $4 THEN 'super_admin' ELSE rol END,
               estado_acceso = CASE WHEN $4 THEN 'activo' ELSE estado_acceso END,
               actualizado_en = NOW()
           WHERE id = $1
           RETURNING id, correo_google AS email, nombre AS name, google_sub AS "googleSub",
                     rol AS role, estado_acceso AS status`,
          [existentePorIdentidad.rows[0].id, correo, nombre, activarAdminInicial]
        );
        if (activarAdminInicial) {
          await finalizarConfiguracionAdminInicial(cliente, adminSetupTokenHash, usuario.rows[0].id);
        }
        await cliente.query("COMMIT");
        return usuario.rows[0];
      }

      const existentePorCorreo = await cliente.query(
        `SELECT id, google_sub AS "googleSub"
         FROM usuarios
         WHERE lower(correo_google) = $1
         FOR UPDATE`,
        [correo]
      );
      if (existentePorCorreo.rowCount) {
        const usuarioExistente = existentePorCorreo.rows[0];
        if (usuarioExistente.googleSub) {
          const error = new Error("La cuenta de Google ya está asociada a otra identidad.");
          error.statusCode = 409;
          throw error;
        }
        const usuario = await cliente.query(
          `UPDATE usuarios
           SET google_sub = $2,
               correo_google = $3,
               nombre = $4,
               rol = CASE WHEN $5 THEN 'super_admin' ELSE rol END,
               estado_acceso = CASE WHEN $5 THEN 'activo' ELSE estado_acceso END,
               actualizado_en = NOW()
           WHERE id = $1
           RETURNING id, correo_google AS email, nombre AS name, google_sub AS "googleSub",
                     rol AS role, estado_acceso AS status`,
          [usuarioExistente.id, googleSub, correo, nombre, activarAdminInicial]
        );
        if (activarAdminInicial) {
          await finalizarConfiguracionAdminInicial(cliente, adminSetupTokenHash, usuario.rows[0].id);
        }
        await cliente.query("COMMIT");
        return usuario.rows[0];
      }

      const usuario = await cliente.query(
        `INSERT INTO usuarios (correo_google, nombre, google_sub, rol, estado_acceso)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, correo_google AS email, nombre AS name, google_sub AS "googleSub",
                   rol AS role, estado_acceso AS status`,
        [correo, nombre, googleSub, activarAdminInicial ? "super_admin" : "usuario", activarAdminInicial ? "activo" : "pendiente"]
      );
      if (activarAdminInicial) {
        await finalizarConfiguracionAdminInicial(cliente, adminSetupTokenHash, usuario.rows[0].id);
      }
      await cliente.query("COMMIT");
      return usuario.rows[0];
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function listarUsuariosGoogle() {
    const resultado = await grupoConexiones.query(
      `SELECT usuario.id, usuario.correo_google AS email, usuario.nombre AS name,
              usuario.rol AS role, usuario.estado_acceso AS status,
              usuario.creado_en AS "createdAt", sesion.creado_en AS "lastLoginAt"
       FROM usuarios AS usuario
       LEFT JOIN sesiones_autenticacion AS sesion ON sesion.usuario_id = usuario.id
       ORDER BY CASE usuario.estado_acceso
                  WHEN 'pendiente' THEN 0
                  WHEN 'activo' THEN 1
                  ELSE 2
                END,
                usuario.creado_en, usuario.id`
    );
    return resultado.rows;
  }

  async function obtenerUsuarioGooglePorId(userId) {
    if (!Number.isSafeInteger(userId) || userId < 1) return null;
    const resultado = await grupoConexiones.query(
      `SELECT id, correo_google AS email, nombre AS name,
              rol AS role, estado_acceso AS status, creado_en AS "createdAt"
       FROM usuarios
       WHERE id = $1`,
      [userId]
    );
    return resultado.rows[0] || null;
  }

  async function tieneEstadoUsuario(userId) {
    const schema = esquemaUsuario(userId);
    if (!schema) return true;
    const resultado = await grupoConexiones.query(
      "SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS has_state",
      [schema]
    );
    return resultado.rows[0].has_state;
  }

  async function registrarAccesoAdmin({ adminId, userId, action }) {
    if (
      !Number.isSafeInteger(adminId) ||
      adminId < 1 ||
      !Number.isSafeInteger(userId) ||
      userId < 1 ||
      action !== "consultar_datos"
    ) {
      const error = new Error("Los datos de auditoría administrativa no son válidos.");
      error.statusCode = 400;
      throw error;
    }
    const resultado = await grupoConexiones.query(
      `INSERT INTO auditoria_accesos_admin (admin_usuario_id, usuario_objetivo_id, accion)
       SELECT $1, $2, $3
       WHERE EXISTS (
         SELECT 1 FROM usuarios
         WHERE id = $1 AND rol IN ('admin', 'super_admin') AND estado_acceso = 'activo'
       )
       RETURNING id`,
      [adminId, userId, action]
    );
    if (!resultado.rowCount) {
      const error = new Error("Se requiere una cuenta de administrador activa.");
      error.statusCode = 403;
      throw error;
    }
  }

  async function listarAccesosAdminUsuario(userId) {
    const resultado = await grupoConexiones.query(
      `SELECT registro.accion AS action, registro.creado_en AS "createdAt",
              administrador.nombre AS "adminName",
              administrador.correo_google AS "adminEmail"
       FROM auditoria_accesos_admin AS registro
       JOIN usuarios AS administrador ON administrador.id = registro.admin_usuario_id
       WHERE registro.usuario_objetivo_id = $1
       ORDER BY registro.creado_en DESC, registro.id DESC
       LIMIT 500`,
      [userId]
    );
    return resultado.rows;
  }

  async function actualizarEstadoUsuarioGoogle(userId, status, actorId) {
    if (!Number.isSafeInteger(userId) || userId < 1 || !Number.isSafeInteger(actorId) || actorId < 1) {
      const error = new Error("El usuario indicado no es válido.");
      error.statusCode = 400;
      throw error;
    }
    if (!["activo", "bloqueado"].includes(status)) {
      const error = new Error("El estado de acceso solicitado no es válido.");
      error.statusCode = 400;
      throw error;
    }
    if (userId === actorId) {
      const error = new Error("No puedes cambiar tu propio acceso.");
      error.statusCode = 409;
      throw error;
    }

    const actor = await grupoConexiones.query(
      "SELECT id, rol AS role FROM usuarios WHERE id = $1 AND rol IN ('admin', 'super_admin') AND estado_acceso = 'activo'",
      [actorId]
    );
    if (!actor.rowCount) {
      const error = new Error("Se requiere una cuenta de administrador activa.");
      error.statusCode = 403;
      throw error;
    }
    const destino = await grupoConexiones.query(
      "SELECT id FROM usuarios WHERE id = $1",
      [userId]
    );
    if (!destino.rowCount) return null;
    if (status === "activo") await asegurarEstadoUsuario(userId);

    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query(
        "SELECT pg_advisory_xact_lock(hashtext($1))",
        ["fisioclara_admin_user_access"]
      );
      const actorActual = await cliente.query(
        "SELECT id, rol AS role FROM usuarios WHERE id = $1 AND rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' FOR UPDATE",
        [actorId]
      );
      if (!actorActual.rowCount) {
        const error = new Error("Se requiere una cuenta de administrador activa.");
        error.statusCode = 403;
        throw error;
      }
      const usuarioActual = await cliente.query(
        "SELECT id, rol AS role, estado_acceso AS status FROM usuarios WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (!usuarioActual.rowCount) {
        await cliente.query("COMMIT");
        return null;
      }
      if (
        usuarioActual.rows[0].role === "super_admin" &&
        (actor.rowCount ? actor.rows[0].role : "admin") !== "super_admin"
      ) {
        const error = new Error("Solo un super administrador puede suspender a otro super administrador.");
        error.statusCode = 403;
        throw error;
      }
      if (
        usuarioActual.rows[0].role === "admin" &&
        (actor.rowCount ? actor.rows[0].role : "admin") !== "super_admin"
      ) {
        const error = new Error("Solo un super administrador puede suspender a otro administrador.");
        error.statusCode = 403;
        throw error;
      }
      if (usuarioActual.rows[0].role === "super_admin" && status === "bloqueado") {
        const superAdministradoresActivos = await cliente.query(
          "SELECT COUNT(*)::INTEGER AS cantidad FROM usuarios WHERE rol = 'super_admin' AND estado_acceso = 'activo' AND id <> $1",
          [userId]
        );
        if (superAdministradoresActivos.rows[0].cantidad < 1) {
          const error = new Error("No se puede bloquear al último super administrador activo.");
          error.statusCode = 409;
          throw error;
        }
      }
      if (usuarioActual.rows[0].role === "admin" && status === "bloqueado") {
        const administradoresActivos = await cliente.query(
          `SELECT COUNT(*)::INTEGER AS cantidad
           FROM usuarios
           WHERE rol IN ('admin', 'super_admin')
             AND estado_acceso = 'activo'
             AND id <> $1`,
          [userId]
        );
        if (administradoresActivos.rows[0].cantidad < 1) {
          const error = new Error("No se puede bloquear al último administrador activo.");
          error.statusCode = 409;
          throw error;
        }
      }
      const accion = status === "bloqueado"
        ? "bloquear_usuario"
        : usuarioActual.rows[0].status === "pendiente"
          ? "aprobar_usuario"
          : "reactivar_usuario";
      const actualizado = await cliente.query(
        `UPDATE usuarios
         SET estado_acceso = $2, actualizado_en = NOW()
         WHERE id = $1
         RETURNING id, correo_google AS email, nombre AS name,
                   rol AS role, estado_acceso AS status`,
        [userId, status]
      );
      if (usuarioActual.rows[0].status !== status) {
        await cliente.query(
          `INSERT INTO auditoria_accesos_admin (admin_usuario_id, usuario_objetivo_id, accion)
           VALUES ($1, $2, $3)`,
          [actorId, userId, accion]
        );
      }
      if (status === "bloqueado") {
        await cliente.query("DELETE FROM sesiones_autenticacion WHERE usuario_id = $1", [userId]);
      }
      await cliente.query("COMMIT");
      return actualizado.rows[0];
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function actualizarRolUsuarioGoogle(userId, role, actorId) {
    if (!Number.isSafeInteger(userId) || userId < 1 || !Number.isSafeInteger(actorId) || actorId < 1) {
      const error = new Error("El usuario indicado no es válido.");
      error.statusCode = 400;
      throw error;
    }
    if (!["admin", "super_admin", "usuario"].includes(role)) {
      const error = new Error("El rol solicitado no es válido.");
      error.statusCode = 400;
      throw error;
    }
    if (userId === actorId) {
      const error = new Error("No puedes cambiar tu propio rol.");
      error.statusCode = 409;
      throw error;
    }

    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query(
        "SELECT pg_advisory_xact_lock(hashtext($1))",
        ["fisioclara_admin_user_access"]
      );
      const actor = await cliente.query(
        "SELECT id, rol AS role FROM usuarios WHERE id = $1 AND rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' FOR UPDATE",
        [actorId]
      );
      if (!actor.rowCount) {
        const error = new Error("Se requiere una cuenta de administrador activa.");
        error.statusCode = 403;
        throw error;
      }

      const usuario = await cliente.query(
        `SELECT id, correo_google AS email, nombre AS name,
                rol AS role, estado_acceso AS status
         FROM usuarios WHERE id = $1 FOR UPDATE`,
        [userId]
      );
      if (!usuario.rowCount) {
        await cliente.query("COMMIT");
        return null;
      }
      const actual = usuario.rows[0];
      if (actual.role === "super_admin" && actor.rows[0].role !== "super_admin") {
        const error = new Error("Solo un super administrador puede modificar otro super administrador.");
        error.statusCode = 403;
        throw error;
      }
      if (actual.role === "admin" && actor.rows[0].role !== "super_admin") {
        const error = new Error("Solo un super administrador puede modificar el rol de otro administrador.");
        error.statusCode = 403;
        throw error;
      }
      if (role === "super_admin" && actor.rows[0].role !== "super_admin") {
        const error = new Error("Solo un super administrador puede otorgar el rol de super administrador.");
        error.statusCode = 403;
        throw error;
      }
      if (actual.role === role) {
        await cliente.query("COMMIT");
        return actual;
      }
      if (role === "admin" && actual.status !== "activo") {
        const error = new Error("Activa la cuenta antes de otorgarle permisos de administrador.");
        error.statusCode = 409;
        throw error;
      }
      if (actual.role === "super_admin" && role !== "super_admin" && actual.status === "activo") {
        const superAdministradoresActivos = await cliente.query(
          "SELECT COUNT(*)::INTEGER AS cantidad FROM usuarios WHERE rol = 'super_admin' AND estado_acceso = 'activo' AND id <> $1",
          [userId]
        );
        if (superAdministradoresActivos.rows[0].cantidad < 1) {
          const error = new Error("No se puede quitar el rol al último super administrador activo.");
          error.statusCode = 409;
          throw error;
        }
      }
      if (actual.role === "admin" && role === "usuario" && actual.status === "activo") {
        const administradoresActivos = await cliente.query(
          `SELECT COUNT(*)::INTEGER AS cantidad
           FROM usuarios
           WHERE rol IN ('admin', 'super_admin')
             AND estado_acceso = 'activo'
             AND id <> $1`,
          [userId]
        );
        if (administradoresActivos.rows[0].cantidad < 1) {
          const error = new Error("No se puede quitar el rol al último administrador activo.");
          error.statusCode = 409;
          throw error;
        }
      }

      const actualizado = await cliente.query(
        `UPDATE usuarios SET rol = $2, actualizado_en = NOW()
         WHERE id = $1
         RETURNING id, correo_google AS email, nombre AS name,
                   rol AS role, estado_acceso AS status`,
        [userId, role]
      );
      await cliente.query(
        `INSERT INTO auditoria_accesos_admin (admin_usuario_id, usuario_objetivo_id, accion)
         VALUES ($1, $2, $3)`,
        [actorId, userId, role === "admin" ? "promover_administrador" : "revocar_administrador"]
      );
      await cliente.query("COMMIT");
      return actualizado.rows[0];
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function eliminarUsuarioGoogle(userId, actorId) {
    if (!Number.isSafeInteger(userId) || userId < 1 || !Number.isSafeInteger(actorId) || actorId < 1) {
      const error = new Error("El usuario indicado no es válido.");
      error.statusCode = 400;
      throw error;
    }
    if (userId === actorId || userId === 1) {
      const error = new Error("No puedes eliminar tu propia cuenta ni la cuenta principal.");
      error.statusCode = 409;
      throw error;
    }

    const cliente = await grupoMigraciones.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query(
        "SELECT pg_advisory_xact_lock(hashtext($1))",
        ["fisioclara_admin_user_access"]
      );
      const actorActual = await cliente.query(
        "SELECT id, rol AS role FROM usuarios WHERE id = $1 AND rol IN ('admin', 'super_admin') AND estado_acceso = 'activo' FOR UPDATE",
        [actorId]
      );
      if (!actorActual.rowCount) {
        const error = new Error("Se requiere una cuenta de administrador activa.");
        error.statusCode = 403;
        throw error;
      }

      const usuarioActual = await cliente.query(
        "SELECT rol FROM usuarios WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (!usuarioActual.rowCount) {
        await cliente.query("COMMIT");
        return null;
      }
      if (["admin", "super_admin"].includes(usuarioActual.rows[0].rol)) {
        const error = new Error("Las cuentas administradoras no se pueden eliminar desde este panel.");
        error.statusCode = 409;
        throw error;
      }

      const schema = esquemaUsuario(userId);
      if (schema) await cliente.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await cliente.query(
        `DELETE FROM auditoria_accesos_admin
         WHERE usuario_objetivo_id = $1 OR admin_usuario_id = $1`,
        [userId]
      );
      await cliente.query("DELETE FROM usuarios WHERE id = $1", [userId]);
      await cliente.query("COMMIT");
      return { id: userId, deleted: true };
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function obtenerUsuarioGoogleAutorizado() {
    const resultado = await grupoConexiones.query(
      "SELECT id, correo_google AS email, nombre AS name FROM usuarios WHERE id = 1"
    );
    return resultado.rows[0] || null;
  }

  async function asegurarUsuarioGoogleAutorizado(correoInicial) {
    const existente = await obtenerUsuarioGoogleAutorizado();
    if (existente) return existente;

    const correos = typeof correoInicial === "string"
      ? correoInicial.split(",").map((correo) => correo.trim().toLowerCase()).filter(Boolean)
      : [];
    if (correos.length === 0) return null;
    if (correos.length !== 1 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correos[0])) {
      throw new Error("FISIOCLARA_ALLOWED_EMAIL debe contener un único correo válido para asignar el titular de los datos existentes.");
    }

    await grupoConexiones.query(
      `INSERT INTO usuarios (id, correo_google, nombre)
       VALUES (1, $1, $1)
       ON CONFLICT DO NOTHING`,
      [correos[0]]
    );
    await grupoConexiones.query(
      `SELECT setval(
         pg_get_serial_sequence('usuarios', 'id'),
         GREATEST(COALESCE((SELECT MAX(id) FROM usuarios), 1), 1),
         TRUE
       )`
    );
    return obtenerUsuarioGoogleAutorizado();
  }

  async function crearSesionAutenticacion({ tokenHash, csrfToken, userId, name, expiresAt, tabIdHash }) {
    const cliente = await grupoConexiones.connect();
    try {
      await cliente.query("BEGIN");
      const usuario = await cliente.query(
        `UPDATE usuarios
         SET nombre = $2, actualizado_en = NOW()
         WHERE id = $1 AND estado_acceso = 'activo'
         RETURNING id`,
        [userId, name]
      );
      if (!usuario.rowCount) {
        const error = new Error("La cuenta está pendiente de aprobación o bloqueada.");
        error.statusCode = 403;
        throw error;
      }
      await cliente.query("DELETE FROM sesiones_autenticacion WHERE expira_en <= NOW()");
      await cliente.query(
        `INSERT INTO sesiones_autenticacion
           (token_hash, csrf_token, usuario_id, expira_en, tab_id_hash)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (usuario_id) DO UPDATE
         SET token_hash = EXCLUDED.token_hash,
             csrf_token = EXCLUDED.csrf_token,
             creado_en = NOW(),
             expira_en = EXCLUDED.expira_en,
             tab_id_hash = EXCLUDED.tab_id_hash`,
        [tokenHash, csrfToken, userId, expiresAt, tabIdHash ?? null]
      );
      await cliente.query("COMMIT");
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally {
      cliente.release();
    }
  }

  async function obtenerSesionAutenticacion(tokenHash, tabIdHash) {
    if (typeof tabIdHash !== "string") return null;
    const resultado = await grupoConexiones.query(
      `WITH claimed AS (
         UPDATE sesiones_autenticacion
         SET tab_id_hash = $2
         WHERE token_hash = $1 AND expira_en > NOW() AND tab_id_hash IS NULL
         RETURNING token_hash
       )
       SELECT sesion.csrf_token AS "csrfToken", usuario.id AS "userId",
              usuario.correo_google AS email, usuario.nombre AS name,
              usuario.rol AS role
       FROM sesiones_autenticacion AS sesion
       JOIN usuarios AS usuario ON usuario.id = sesion.usuario_id
       WHERE sesion.token_hash = $1
         AND sesion.expira_en > NOW()
         AND (sesion.tab_id_hash = $2 OR EXISTS (SELECT 1 FROM claimed))
         AND usuario.estado_acceso = 'activo'`,
      [tokenHash, tabIdHash]
    );
    return resultado.rows[0] || null;
  }

  async function eliminarSesionAutenticacion(tokenHash) {
    await grupoConexiones.query(
      "DELETE FROM sesiones_autenticacion WHERE token_hash = $1",
      [tokenHash]
    );
  }

  function paraUsuario(userId) {
    const schema = esquemaUsuario(userId);
    return {
      readState: async () => {
        await asegurarEstadoUsuario(userId);
        return leerEstado(schema);
      },
      readFinancialHistory: async () => {
        await asegurarEstadoUsuario(userId);
        return leerHistorialFinanciero(schema);
      },
      writeState: async (estado, options = {}) => {
        await asegurarEstadoUsuario(userId);
        return escribirEstado(estado, options, schema);
      },
      listActivity: async (options) => {
        await asegurarEstadoUsuario(userId);
        return listarActividadUsuario(schema, options);
      },
      readOnboardingProgress: async (role) =>
        leerOnboardingProgreso(userId, role),
      writeOnboardingProgress: async (role, progress, expectedRevision) =>
        escribirOnboardingProgreso(userId, role, progress, expectedRevision),
      deleteOnboardingProgress: async (role) =>
        eliminarOnboardingProgreso(userId, role),
      readGoogleCalendarConnection: async () => {
        await asegurarEstadoUsuario(userId);
        return leerConexionGoogleCalendar(schema);
      },
      saveGoogleCalendarConnection: async (connection) => {
        await asegurarEstadoUsuario(userId);
        return guardarConexionGoogleCalendar(schema, connection);
      },
      deleteGoogleCalendarConnection: async () => {
        await asegurarEstadoUsuario(userId);
        return eliminarConexionGoogleCalendar(schema);
      },
      readGoogleCalendarStatus: async () => {
        await asegurarEstadoUsuario(userId);
        return obtenerEstadoGoogleCalendar(schema);
      },
      enqueueGoogleCalendarAppointments: async (state) => {
        await asegurarEstadoUsuario(userId);
        return encolarCitasGoogleCalendar(schema, state);
      },
      retryGoogleCalendarJobs: async () => {
        await asegurarEstadoUsuario(userId);
        return reintentarTrabajosGoogleCalendar(schema);
      },
      claimGoogleCalendarJobs: async (limit) => {
        await asegurarEstadoUsuario(userId);
        return reclamarTrabajosGoogleCalendar(schema, limit);
      },
      completeGoogleCalendarJob: async (job) => {
        await asegurarEstadoUsuario(userId);
        return completarTrabajoGoogleCalendar(schema, job);
      },
      failGoogleCalendarJob: async (job) => {
        await asegurarEstadoUsuario(userId);
        return fallarTrabajoGoogleCalendar(schema, job);
      },
      health: salud
    };
  }

  return {
    readState: leerEstado,
    writeState: escribirEstado,
    close: cerrar,
    health: salud,
    ensureAuthorizedGoogleUser: asegurarUsuarioGoogleAutorizado,
    getAuthorizedGoogleUser: obtenerUsuarioGoogleAutorizado,
    findOrCreateGoogleUser: buscarOCrearUsuarioGoogle,
    createInitialAdminSetupLink: crearEnlaceAdminInicial,
    validateInitialAdminSetupLink: validarEnlaceAdminInicial,
    listGoogleUsers: listarUsuariosGoogle,
    getGoogleUserById: obtenerUsuarioGooglePorId,
    hasUserState: tieneEstadoUsuario,
    logAdminAccess: registrarAccesoAdmin,
    listAdminAccessHistory: listarAccesosAdminUsuario,
    readAdminFinancialHistory: leerHistorialFinancieroAdmin,
    updateGoogleUserAccess: actualizarEstadoUsuarioGoogle,
    updateGoogleUserRole: actualizarRolUsuarioGoogle,
    deleteGoogleUser: eliminarUsuarioGoogle,
    ensureUserState: asegurarEstadoUsuario,
    readOnboardingProgress: (role) => leerOnboardingProgreso(1, role),
    writeOnboardingProgress: (role, progress, expectedRevision) =>
      escribirOnboardingProgreso(1, role, progress, expectedRevision),
    deleteOnboardingProgress: (role) => eliminarOnboardingProgreso(1, role),
    readGoogleCalendarConnection: () => leerConexionGoogleCalendar(),
    saveGoogleCalendarConnection: (connection) => guardarConexionGoogleCalendar(null, connection),
    deleteGoogleCalendarConnection: () => eliminarConexionGoogleCalendar(),
    readGoogleCalendarStatus: () => obtenerEstadoGoogleCalendar(),
    enqueueGoogleCalendarAppointments: (state) =>
      encolarCitasGoogleCalendar(null, state),
    retryGoogleCalendarJobs: () => reintentarTrabajosGoogleCalendar(),
    claimGoogleCalendarJobs: (limit) => reclamarTrabajosGoogleCalendar(null, limit),
    completeGoogleCalendarJob: (job) => completarTrabajoGoogleCalendar(null, job),
    failGoogleCalendarJob: (job) => fallarTrabajoGoogleCalendar(null, job),
    forUser: paraUsuario,
    createAuthSession: crearSesionAutenticacion,
    getAuthSession: obtenerSesionAutenticacion,
    deleteAuthSession: eliminarSesionAutenticacion
  };
}

async function concederPrivilegiosAplicacion(grupoMigraciones, grupoConexiones, esquema) {
  const [{ rows: migracionUsuario }, { rows: aplicacionUsuario }] = await Promise.all([
    grupoMigraciones.query("SELECT current_user AS nombre"),
    grupoConexiones.query("SELECT current_user AS nombre")
  ]);
  const usuarioMigracion = migracionUsuario[0]?.nombre;
  const usuario = aplicacionUsuario[0]?.nombre;
  if (!usuario || !usuarioMigracion) {
    throw new Error("No se pudieron identificar los usuarios PostgreSQL para configurar sus permisos.");
  }
  if (usuario === usuarioMigracion) return;
  const usuarioSql = `"${usuario.replaceAll('"', '""')}"`;
  const esquemaSql = `"${esquema}"`;

  await grupoMigraciones.query(`
    GRANT USAGE ON SCHEMA ${esquemaSql} TO ${usuarioSql};
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ${esquemaSql} TO ${usuarioSql};
    GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA ${esquemaSql} TO ${usuarioSql};
    ALTER DEFAULT PRIVILEGES IN SCHEMA ${esquemaSql}
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${usuarioSql};
    ALTER DEFAULT PRIVILEGES IN SCHEMA ${esquemaSql}
      GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO ${usuarioSql};
  `);
}
