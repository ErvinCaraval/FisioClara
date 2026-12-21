import { ALMACENAMIENTO_CLAVE } from "../config/constants.js";
import * as predeterminadoApi from "./api.js";
import {
  construirLimpioEstado,
  esEstadoEfectivamenteVacio,
  normalizarEstado,
  validarRespaldo as validarRespaldoDatos
} from "./migrations.js";
import { obtenerActualHoraBogota, obtenerHoyISO } from "./periods.js";
import { obtenerNavegadorAlmacenamiento } from "./storage.js";
import { conciliarCitaSeries } from "../domain/appointments.js";

const VALOR_AUSENTE = Symbol("valor ausente");

function sonIguales(a, b) {
  if (a === VALOR_AUSENTE || b === VALOR_AUSENTE) return a === b;
  return JSON.stringify(a) === JSON.stringify(b);
}

function clonarValor(valor) {
  return valor === VALOR_AUSENTE ? VALOR_AUSENTE : JSON.parse(JSON.stringify(valor));
}

function crearErrorConflicto(ruta, revision) {
  const error = new Error(
    `Hay cambios simultáneos incompatibles en ${ruta}. Tu copia local se conservó; revisa y vuelve a sincronizar.`
  );
  error.status = 409;
  error.data = { currentRevision: revision, conflictPath: ruta };
  return error;
}

function identificarElementoArreglo(elemento) {
  if (typeof elemento === "string" || (typeof elemento === "number" && Number.isFinite(elemento))) {
    return { tipo: "primitivo", clave: `${typeof elemento}:${elemento}` };
  }
  if (!elemento || typeof elemento !== "object" || Array.isArray(elemento)) return null;
  if (typeof elemento.id === "string" && elemento.id) {
    return { tipo: "id", clave: `id:${elemento.id}` };
  }
  if (
    typeof elemento.fecha === "string" &&
    typeof elemento.omitida === "boolean" &&
    (
      elemento.gastoId === null ||
      elemento.gastoId === undefined ||
      typeof elemento.gastoId === "string"
    )
  ) {
    return { tipo: "fecha", clave: `fecha:${elemento.fecha}` };
  }
  return null;
}

function combinarArreglos(base, local, remoto, ruta, revision) {
  const convertirAMapa = (elementos) => {
    if (elementos === VALOR_AUSENTE) return { mapa: new Map(), tipo: null };
    const resultado = new Map();
    let tipo = null;
    for (const elemento of elementos) {
      const identidad = identificarElementoArreglo(elemento);
      if (
        !identidad ||
        (tipo && tipo !== identidad.tipo) ||
        resultado.has(identidad.clave)
      ) {
        throw crearErrorConflicto(ruta, revision);
      }
      tipo = identidad.tipo;
      resultado.set(identidad.clave, elemento);
    }
    return { mapa: resultado, tipo };
  };
  const baseDatos = convertirAMapa(base);
  const localDatos = convertirAMapa(local);
  const remotoDatos = convertirAMapa(remoto);
  const tipos = [baseDatos, localDatos, remotoDatos]
    .map((datos) => datos.tipo)
    .filter(Boolean);
  if (new Set(tipos).size > 1) throw crearErrorConflicto(ruta, revision);

  const { mapa: basePorClave } = baseDatos;
  const { mapa: localPorClave } = localDatos;
  const { mapa: remotoPorClave } = remotoDatos;
  const claves = new Set([
    ...basePorClave.keys(),
    ...remotoPorClave.keys(),
    ...localPorClave.keys()
  ]);
  const fusionados = new Map();

  for (const clave of claves) {
    const original = basePorClave.has(clave) ? basePorClave.get(clave) : VALOR_AUSENTE;
    const actual = localPorClave.has(clave) ? localPorClave.get(clave) : VALOR_AUSENTE;
    const guardado = remotoPorClave.has(clave) ? remotoPorClave.get(clave) : VALOR_AUSENTE;
    const valor = combinarValores(original, actual, guardado, `${ruta}[${clave}]`, revision);
    if (valor !== VALOR_AUSENTE) fusionados.set(clave, valor);
  }

  const orden = [...remotoPorClave.keys(), ...localPorClave.keys()].filter(
    (clave, indice, lista) => lista.indexOf(clave) === indice && fusionados.has(clave)
  );
  return orden.map((clave) => fusionados.get(clave));
}

function combinarValores(base, local, remoto, ruta, revision) {
  if (sonIguales(local, base)) return clonarValor(remoto);
  if (sonIguales(remoto, base) || sonIguales(local, remoto)) return clonarValor(local);

  if (
    (base === VALOR_AUSENTE || Array.isArray(base)) &&
    (local === VALOR_AUSENTE || Array.isArray(local)) &&
    (remoto === VALOR_AUSENTE || Array.isArray(remoto))
  ) {
    return combinarArreglos(base, local, remoto, ruta, revision);
  }

  const sonObjetos = (valor) =>
    valor === VALOR_AUSENTE ||
    (valor !== null && typeof valor === "object" && !Array.isArray(valor));
  if (sonObjetos(base) && sonObjetos(local) && sonObjetos(remoto)) {
    const baseObjeto = base === VALOR_AUSENTE ? {} : base;
    const localObjeto = local === VALOR_AUSENTE ? {} : local;
    const remotoObjeto = remoto === VALOR_AUSENTE ? {} : remoto;
    const claves = new Set([
      ...Object.keys(baseObjeto),
      ...Object.keys(localObjeto),
      ...Object.keys(remotoObjeto)
    ]);
    const resultado = {};
    for (const clave of claves) {
      const valor = combinarValores(
        Object.hasOwn(baseObjeto, clave) ? baseObjeto[clave] : VALOR_AUSENTE,
        Object.hasOwn(localObjeto, clave) ? localObjeto[clave] : VALOR_AUSENTE,
        Object.hasOwn(remotoObjeto, clave) ? remotoObjeto[clave] : VALOR_AUSENTE,
        `${ruta}.${clave}`,
        revision
      );
      if (valor !== VALOR_AUSENTE) resultado[clave] = valor;
    }
    return resultado;
  }

  throw crearErrorConflicto(ruta, revision);
}

/**
 * Crea el almacén central de estado con persistencia local, sincronización remota y cola optimista.
 * @param {object} [opciones] Dependencias (`storage`, `api`, `onError`, `nowProvider`, `userId`).
 * @returns {object} Instancia del almacén de estado.
 */
export function crearAlmacen({
  storage: almacenamiento = obtenerNavegadorAlmacenamiento(),
  api = predeterminadoApi,
  onError: alError = null,
  nowProvider: ahoraProvider = obtenerHoyISO,
  userId = null
} = {}) {
  const claveAlmacenamiento = Number.isSafeInteger(userId) && userId > 1
    ? `${ALMACENAMIENTO_CLAVE}:usuario:${userId}`
    : ALMACENAMIENTO_CLAVE;
  let persistenciaError = null;
  let ilegibleAlmacenamiento = false;
  let servidorEnabled = false;
  let remotoRevision = null;
  let ultimoSyncedEstado = null;
  let metricasQueue = Promise.resolve();
  let sincronizacionEstado = "local"; // "local" | "syncing" | "synced" | "offline" | "error"
  let sincronizacionMensaje = "Guardado en este dispositivo";
  let sincronizacionEnFlight = false;
  let sincronizacionQueued = false;
  let sincronizacionPromesa = null;
  let remotoQueue = Promise.resolve();

  const listeners = new Set();
  const sincronizacionListeners = new Set();

  function establecerSincronizacionEstado(estado, mensaje) {
    sincronizacionEstado = estado;
    sincronizacionMensaje = mensaje;
    sincronizacionListeners.forEach((oyente) => oyente({ status: sincronizacionEstado, message: sincronizacionMensaje, revision: remotoRevision }));
  }

  function informarPersistenciaError(mensaje, error, notificar = true) {
    persistenciaError = { message: mensaje, cause: error };
    console.error(mensaje, error);
    if (notificar && typeof alError === "function") {
      alError(mensaje, error);
    }
  }

  function persistirEstado(siguienteEstado, permitirIlegible = false, notificar = true) {
    if (ilegibleAlmacenamiento && !permitirIlegible) {
      const error = new Error("No se sobrescribieron los datos guardados porque no pudieron leerse.");
      informarPersistenciaError(error.message, persistenciaError?.cause || error, notificar);
      if (notificar) throw error;
      return false;
    }

    try {
      almacenamiento.setItem(claveAlmacenamiento, JSON.stringify(siguienteEstado));
      persistenciaError = null;
      ilegibleAlmacenamiento = false;
      return true;
    } catch (error) {
      informarPersistenciaError("No se pudieron guardar los cambios en este navegador.", error, notificar);
      if (notificar) throw error;
      return false;
    }
  }

  function cargarEstado() {
    const hoyISO = ahoraProvider();
    let crudo;
    try {
      crudo = almacenamiento.getItem(claveAlmacenamiento);
    } catch (error) {
      ilegibleAlmacenamiento = true;
      informarPersistenciaError(
        "No se pudo leer el almacenamiento local; no se sobrescribirán datos existentes.",
        error,
        false
      );
      return construirLimpioEstado(hoyISO);
    }

    if (!crudo) {
      const limpioEstado = construirLimpioEstado(hoyISO);
      persistirEstado(limpioEstado, true, false);
      return limpioEstado;
    }

    let guardado;
    try {
      guardado = JSON.parse(crudo);
      if (!guardado || typeof guardado !== "object" || Array.isArray(guardado)) {
        throw new TypeError("El estado guardado no es un objeto válido.");
      }
    } catch (error) {
      ilegibleAlmacenamiento = true;
      informarPersistenciaError(
        "Los datos guardados están dañados; no se sobrescribirán automáticamente.",
        error,
        false
      );
      return construirLimpioEstado(hoyISO);
    }

    const resultado = normalizarEstado(guardado, hoyISO);
    if (JSON.stringify(resultado.state) !== crudo || resultado.categoriesChanged) {
      persistirEstado(resultado.state, false, false);
    }
    return resultado.state;
  }

  let estado = cargarEstado();

  function notificarListeners() {
    listeners.forEach((oyente) => oyente(estado));
  }

  function aplicarEstadoConfirmado(resultado, estadoEnviado) {
    if (!resultado?.state || typeof resultado.state !== "object") {
      ultimoSyncedEstado = estadoEnviado;
      return;
    }

    const estadoSinCambiosDuranteEnvio = JSON.stringify(estado) === estadoEnviado;
    const gastosExistentes = new Map(estado.otrosGastos.map((gasto) => [gasto.id, gasto]));
    let cambio = false;
    for (const gasto of resultado.state.otrosGastos || []) {
      const gastoLocal = gastosExistentes.get(gasto.id);
      if (
        gastoLocal &&
        gastoLocal.tipo === undefined &&
        gasto.tipo &&
        gastoLocal.categoria === gasto.categoria
      ) {
        gastoLocal.tipo = gasto.tipo;
        cambio = true;
      } else if (gasto.recurrenteId && !gastoLocal) {
        estado.otrosGastos.push(gasto);
        gastosExistentes.set(gasto.id, gasto);
        cambio = true;
      }
    }

    const apartadosExistentes = new Map(estado.apartados.map((apartado) => [apartado.id, apartado]));
    for (const apartadoConfirmado of resultado.state.apartados || []) {
      const apartado = apartadosExistentes.get(apartadoConfirmado.id);
      if (!apartado) continue;
      const entregasPorId = new Map((apartado.entregas || []).map((entrega) => [entrega.id, entrega]));
      for (const entregaConfirmada of apartadoConfirmado.entregas || []) {
        const entrega = entregasPorId.get(entregaConfirmada.id);
        if (!entrega) continue;
        if (!entrega.nombreRegla && entregaConfirmada.nombreRegla) {
          entrega.nombreRegla = entregaConfirmada.nombreRegla;
          cambio = true;
        }
        if (!entrega.periodoId && entregaConfirmada.periodoId) {
          entrega.periodoId = entregaConfirmada.periodoId;
          cambio = true;
        }
      }
    }

    if (!estadoSinCambiosDuranteEnvio) {
      ultimoSyncedEstado = estadoEnviado;
      if (cambio) {
        persistirEstado(estado, true, false);
        notificarListeners();
      }
      return;
    }

    const programacionesPorId = new Map(
      estado.gastosRecurrentes.map((programacion) => [programacion.id, programacion])
    );
    for (const programacionConfirmada of resultado.state.gastosRecurrentes || []) {
      const programacion = programacionesPorId.get(programacionConfirmada.id);
      if (!programacion) continue;

      const ocurrencias = new Map(
        (programacion.ocurrencias || []).map((ocurrencia) => [ocurrencia.fecha, ocurrencia])
      );
      let cambioOcurrencias = false;
      for (const ocurrencia of programacionConfirmada.ocurrencias || []) {
        const anterior = ocurrencias.get(ocurrencia.fecha);
        if (JSON.stringify(anterior) !== JSON.stringify(ocurrencia)) {
          ocurrencias.set(ocurrencia.fecha, ocurrencia);
          cambioOcurrencias = true;
          cambio = true;
        }
      }
      if (cambioOcurrencias) programacion.ocurrencias = [...ocurrencias.values()];
    }

    ultimoSyncedEstado = JSON.stringify(estado);
    if (cambio) {
      persistirEstado(estado, true, false);
      notificarListeners();
    }
  }

  function encolarRemotoOperacion(operacion) {
    const solicitud = remotoQueue.then(operacion);
    remotoQueue = solicitud.then(() => undefined, () => undefined);
    return solicitud;
  }

  async function enviarEstadoRemoto(estadoInstantanea) {
    let estadoEnviado = estadoInstantanea;
    let resultado = null;
    for (let intento = 0; intento < 3; intento += 1) {
      try {
        resultado = await api.pushRemoteState(JSON.parse(estadoEnviado), remotoRevision);
        break;
      } catch (error) {
        if (error.status !== 409 || error.data?.currentRevision === undefined || intento === 2) {
          throw error;
        }
        const masReciente = await api.fetchRemoteState();
        if (!masReciente?.state || typeof masReciente.state !== "object") {
          throw new Error("No se pudo recuperar el estado remoto para resolver el conflicto.");
        }
        if (!ultimoSyncedEstado) throw error;

        const estadoFusionado = combinarValores(
          JSON.parse(ultimoSyncedEstado),
          estado,
          masReciente.state,
          "estado",
          masReciente.revision
        );
        remotoRevision = masReciente.revision;
        ultimoSyncedEstado = JSON.stringify(masReciente.state);
        estado = estadoFusionado;
        estadoEnviado = JSON.stringify(estadoFusionado);
        persistirEstado(estado, false, false);
        notificarListeners();
      }
    }
    if (!resultado) throw new Error("No se pudo guardar el estado después de resolver el conflicto.");
    remotoRevision = resultado.revision;
    aplicarEstadoConfirmado(resultado, estadoEnviado);
  }

  async function flushRemotoSincronizacion() {
    if (!servidorEnabled) return false;
    if (sincronizacionEnFlight) {
      sincronizacionQueued = true;
      if (sincronizacionPromesa) await sincronizacionPromesa;
      if (sincronizacionQueued) return flushRemotoSincronizacion();
      return sincronizacionEstado === "synced";
    }

    sincronizacionEnFlight = true;
    sincronizacionPromesa = (async () => {
      do {
        sincronizacionQueued = false;
        establecerSincronizacionEstado("syncing", "Guardando en base de datos...");
        try {
          await encolarRemotoOperacion(async () => {
            await enviarEstadoRemoto(JSON.stringify(estado));
          });
          establecerSincronizacionEstado("synced", "Sincronizado");
        } catch (error) {
          if (error.status && error.status >= 400 && error.status < 500) {
            establecerSincronizacionEstado("error", error.message || "Validación rechazada por servidor");
            if (typeof alError === "function") alError(error.message);
          } else {
            establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente");
          }
          break;
        }
      }
      while (sincronizacionQueued);
    })();

    try {
      await sincronizacionPromesa;
    } finally {
      sincronizacionEnFlight = false;
      sincronizacionPromesa = null;
    }
    return sincronizacionEstado === "synced";
  }

  async function conciliarDiezmoRemoto() {
    if (!servidorEnabled || typeof api.reconcileRemoteTithe !== "function") return false;
    if (!(await flushRemotoSincronizacion())) return false;

    return encolarRemotoOperacion(async () => {
      const estadoInstantanea = JSON.stringify(estado);
      if (estadoInstantanea !== ultimoSyncedEstado) {
        await enviarEstadoRemoto(estadoInstantanea);
      }

      const resultado = await api.reconcileRemoteTithe();
      if (!resultado?.state || typeof resultado.state !== "object") {
        throw new Error("La conciliación del diezmo no devolvió un estado válido.");
      }
      remotoRevision = resultado.revision;

      const diezmoLocal = estado.apartados.find(
        (apartado) => apartado.id === "apa_diezmo" ||
          (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
      );
      const diezmoRemoto = (resultado.state.apartados || []).find(
        (apartado) => apartado.id === "apa_diezmo" ||
          (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
      );
      let cambio = false;
      if (diezmoLocal && diezmoRemoto) {
        const deducciones = new Map(
          (diezmoLocal.deducciones || []).map((deduccion) => [deduccion.id, deduccion])
        );
        for (const deduccion of diezmoRemoto.deducciones || []) {
          if (JSON.stringify(deducciones.get(deduccion.id)) !== JSON.stringify(deduccion)) {
            deducciones.set(deduccion.id, deduccion);
            cambio = true;
          }
        }
        if (cambio) diezmoLocal.deducciones = [...deducciones.values()];
      }

      if (cambio) {
        persistirEstado(estado, true);
        notificarListeners();
      }
      ultimoSyncedEstado = JSON.stringify(estado);
      return true;
    });
  }

  async function eliminarPeriodosCerrados(ids) {
    if (!servidorEnabled || typeof api.deleteRemoteClosedPeriods !== "function") {
      throw new Error("Conecta la base de datos para eliminar períodos cerrados de forma segura.");
    }
    if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== "string" || !id)) {
      throw new Error("Selecciona al menos un período cerrado válido.");
    }
    if (!(await flushRemotoSincronizacion())) {
      throw new Error("No se pudo sincronizar el historial. Revisa la conexión e inténtalo de nuevo.");
    }

    return encolarRemotoOperacion(async () => {
      const estadoEnviado = JSON.stringify(estado);
      if (estadoEnviado !== ultimoSyncedEstado) await enviarEstadoRemoto(estadoEnviado);
      const instantaneaEnviada = JSON.parse(estadoEnviado);
      const resultado = await api.deleteRemoteClosedPeriods(ids, remotoRevision);
      if (!resultado?.state || typeof resultado.state !== "object") {
        throw new Error("El servidor no devolvió el historial actualizado tras eliminar períodos.");
      }

      remotoRevision = resultado.revision;
      const estadoServidor = normalizarEstado(resultado.state, ahoraProvider()).state;
      if (JSON.stringify(estado) === estadoEnviado) {
        estado = estadoServidor;
      } else {
        const idsEliminados = new Set(resultado.deletedPeriodIds || ids);
        const periodosEliminados = instantaneaEnviada.periodosFinancieros.filter(
          (periodo) => idsEliminados.has(periodo.id)
        );
        estado = normalizarEstado(estado, ahoraProvider()).state;
        estado.periodosFinancieros = estado.periodosFinancieros.filter(
          (periodo) => !idsEliminados.has(periodo.id)
        );
        const citasEliminadas = new Set(resultado.deletedAppointmentIds || []);
        estado.citas = estado.citas.filter((cita) => !citasEliminadas.has(cita.id));
        if (citasEliminadas.size) conciliarCitaSeries(estado);
        estado.cobros = estado.cobros.filter((pago) => !idsEliminados.has(pago.periodoId));
        estado.otrosGastos = estado.otrosGastos.filter((gasto) => !idsEliminados.has(gasto.periodoId));
        const diezmo = estado.apartados.find(
          (apartado) =>
            apartado.id === "apa_diezmo" ||
            (apartado.nombre || "").trim().toLocaleLowerCase() === "diezmo"
        );
        if (Array.isArray(diezmo?.deducciones)) {
          diezmo.deducciones = diezmo.deducciones.filter(
            (deduccion) =>
              !periodosEliminados.some(
                (periodo) => deduccion.inicio >= periodo.inicio && deduccion.fin <= periodo.fin
              )
          );
        }
        const auditoriasEnviadas = new Set(instantaneaEnviada.auditoria.map((registro) => registro.id));
        const auditoriasNuevas = estadoServidor.auditoria.filter(
          (registro) => !auditoriasEnviadas.has(registro.id)
        );
        estado.auditoria.unshift(...auditoriasNuevas);
      }

      ultimoSyncedEstado = JSON.stringify(estadoServidor);
      persistirEstado(estado, true);
      notificarListeners();
      establecerSincronizacionEstado("synced", "Sincronizado");
      if (JSON.stringify(estado) !== ultimoSyncedEstado) void flushRemotoSincronizacion();
      return resultado;
    });
  }

  async function asegurarEstadoRemotoSincronizado() {
    const actualEstado = JSON.stringify(estado);
    if (actualEstado === ultimoSyncedEstado) return;
    const estadoInstantanea = JSON.parse(actualEstado);
    try {
      const synced = await api.pushRemoteState(estadoInstantanea, remotoRevision);
      remotoRevision = synced.revision;
    } catch (error) {
      if (error.status !== 409 || error.data?.currentRevision === undefined) throw error;
      const masReciente = await api.fetchRemoteState();
      remotoRevision = masReciente.revision;
      const synced = await api.pushRemoteState(estadoInstantanea, remotoRevision);
      remotoRevision = synced.revision;
    }
    ultimoSyncedEstado = actualEstado;
  }

  async function obtenerMetricas(inicio, fin, periodo = null) {
    if (!servidorEnabled || typeof api.fetchRemoteMetrics !== "function") return null;
    const solicitud = metricasQueue.then(async () => {
      try {
        return await encolarRemotoOperacion(async () => {
          await asegurarEstadoRemotoSincronizado();
          const resultado = await api.fetchRemoteMetrics(inicio, fin, periodo);
          return resultado.metrics;
        });
      } catch (error) {
        if (error.status && error.status >= 400 && error.status < 500) {
          establecerSincronizacionEstado("error", error.message || "El servidor rechazó la consulta financiera");
        } else {
          establecerSincronizacionEstado("offline", "Sin conexión · Cifras financieras no disponibles");
        }
        throw error;
      }
    });
    metricasQueue = solicitud.then(() => undefined, () => undefined);
    return solicitud;
  }

  async function obtenerProyecciones(periodos, horizonte = 3, referencia = null) {
    if (!servidorEnabled || typeof api.fetchRemoteProjections !== "function") {
      throw new Error("Las proyecciones requieren conexión con el backend.");
    }
    const solicitud = metricasQueue.then(async () => {
      try {
        return await encolarRemotoOperacion(async () => {
          await asegurarEstadoRemotoSincronizado();
          return api.fetchRemoteProjections(periodos, horizonte, referencia);
        });
      } catch (error) {
        if (error.status && error.status >= 400 && error.status < 500) {
          establecerSincronizacionEstado("error", error.message || "El servidor rechazó la consulta de proyecciones");
        } else {
          establecerSincronizacionEstado("offline", "Sin conexión · Proyecciones no disponibles");
        }
        throw error;
      }
    });
    metricasQueue = solicitud.then(() => undefined, () => undefined);
    return solicitud;
  }

  function previsualizarFormulaGasto(expression, variables) {
    if (!servidorEnabled || typeof api.previewRemoteExpenseFormula !== "function") {
      throw new Error("La vista previa de fórmulas requiere conexión con el backend.");
    }
    return encolarRemotoOperacion(() => api.previewRemoteExpenseFormula(expression, variables));
  }

  async function inicializarRemotoSincronizacion() {
    if (!api || typeof api.checkHealth !== "function") return false;
    const healthy = await api.checkHealth();
    if (!healthy) {
      servidorEnabled = false;
      establecerSincronizacionEstado("local", "Modo local");
      return false;
    }

    servidorEnabled = true;
    establecerSincronizacionEstado("syncing", "Conectando base de datos...");

    try {
      const remoto = await api.fetchRemoteState();
      remotoRevision = remoto.revision;

      if (remoto.isEmpty && !esEstadoEfectivamenteVacio(estado)) {
        const estadoInstantanea = JSON.stringify(estado);
        const pushed = await api.pushRemoteState(JSON.parse(estadoInstantanea), remotoRevision);
        remotoRevision = pushed.revision;
        aplicarEstadoConfirmado(pushed, estadoInstantanea);
        establecerSincronizacionEstado("synced", "Sincronizado");
      } else if (!remoto.isEmpty) {
        estado = normalizarEstado(remoto.state, ahoraProvider()).state;
        ultimoSyncedEstado = JSON.stringify(estado);
        persistirEstado(estado, true, false);
        establecerSincronizacionEstado("synced", "Sincronizado");
        notificarListeners();
      } else {
        ultimoSyncedEstado = JSON.stringify(estado);
        establecerSincronizacionEstado("synced", "Sincronizado");
      }
      if (typeof api.reconcileRemoteTithe === "function") {
        try {
          const reconciled = await api.reconcileRemoteTithe();
          remotoRevision = reconciled.revision;
          estado = normalizarEstado(reconciled.state, ahoraProvider()).state;
          ultimoSyncedEstado = JSON.stringify(estado);
          persistirEstado(estado, true, false);
          notificarListeners();
        } catch (error) {
          console.warn("No se pudieron reconciliar los diezmos:", error);
        }
      }
      return true;
    } catch (error) {
      establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente");
      console.warn("No se pudo sincronizar al iniciar:", error);
      return false;
    }
  }

  function suscribir(oyente) {
    listeners.add(oyente);
    return () => listeners.delete(oyente);
  }

  function suscribirSincronizacion(oyente) {
    sincronizacionListeners.add(oyente);
    return () => sincronizacionListeners.delete(oyente);
  }

  function obtenerEstado() {
    return estado;
  }

  function guardarEstado({ notify: notificar = true } = {}) {
    persistirEstado(estado, false, true);
    if (notificar) notificarListeners();
    if (servidorEnabled) {
      void flushRemotoSincronizacion();
    }
  }

  function actualizar(mutator, { audit: auditoria = null, notify: notificar = true } = {}) {
    mutator(estado);
    if (auditoria) {
      agregarAuditoria(auditoria.accion, auditoria.detalle, auditoria.anterior, auditoria.nuevo);
    }
    guardarEstado({ notify: notificar });
    return estado;
  }

  function restablecerALimpioEstado() {
    estado = construirLimpioEstado(ahoraProvider());
    persistirEstado(estado, true);
    notificarListeners();
    if (servidorEnabled) {
      establecerSincronizacionEstado("syncing", "Reiniciando base de datos...");
      void encolarRemotoOperacion(() => api.resetRemoteState())
        .then((res) => {
          remotoRevision = res.revision;
          establecerSincronizacionEstado("synced", "Sincronizado");
        })
        .catch(() => establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente"));
    }
    return estado;
  }

  function validarRespaldo(guardado) {
    return validarRespaldoDatos(guardado, ahoraProvider());
  }

  function restaurarRespaldo(guardado) {
    const restoredEstado = validarRespaldo(guardado);
    persistirEstado(restoredEstado, true);
    estado = restoredEstado;
    notificarListeners();
    if (servidorEnabled) {
      establecerSincronizacionEstado("syncing", "Restaurando en base de datos...");
      void encolarRemotoOperacion(() => api.restoreRemoteBackup(restoredEstado))
        .then((res) => {
          remotoRevision = res.revision;
          establecerSincronizacionEstado("synced", "Sincronizado");
        })
        .catch(() => establecerSincronizacionEstado("offline", "Sin conexión · Guardado localmente"));
    }
    return estado;
  }

  function agregarAuditoria(accion, detalle, anterior, nuevo) {
    estado.auditoria.unshift({
      id: `aud_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      fechaHora: `${estado.meta.hoyISO} ${obtenerActualHoraBogota()}`,
      usuario: "Titular",
      accion,
      detalle,
      anterior: anterior || "—",
      nuevo: nuevo || "—"
    });
  }

  function genIdentificador(prefix) {
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  }

  return {
    getState: obtenerEstado,
    subscribe: suscribir,
    subscribeSync: suscribirSincronizacion,
    initRemoteSync: inicializarRemotoSincronizacion,
    fetchMetrics: obtenerMetricas,
    fetchProjections: obtenerProyecciones,
    previewExpenseFormula: previsualizarFormulaGasto,
    retrySync: flushRemotoSincronizacion,
    reconcileTithe: conciliarDiezmoRemoto,
    deleteClosedPeriods: eliminarPeriodosCerrados,
    getSyncInfo: () => ({ status: sincronizacionEstado, message: sincronizacionMensaje, revision: remotoRevision, backendEnabled: servidorEnabled }),
    saveState: guardarEstado,
    update: actualizar,
    resetToCleanState: restablecerALimpioEstado,
    validateBackup: validarRespaldo,
    restoreBackup: restaurarRespaldo,
    addAudit: agregarAuditoria,
    genId: genIdentificador,
    getPersistenceError: () => persistenciaError
  };
}

let predeterminadoAlmacen = null;

/**
 * Devuelve la instancia compartida del almacén por defecto, creándola si aún no existe.
 * @returns {object} Almacén predeterminado de la aplicación.
 */
export function obtenerAlmacen() {
  if (!predeterminadoAlmacen) {
    predeterminadoAlmacen = crearAlmacen();
  }
  return predeterminadoAlmacen;
}

/**
 * Reemplaza la instancia global del almacén por defecto (útil en pruebas o cambio de sesión).
 * @param {object|null} instancia Nueva instancia de almacén.
 * @returns {void}
 */
export function establecerPredeterminadoAlmacen(instancia) {
  predeterminadoAlmacen = instancia;
}
