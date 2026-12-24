import { obtenerNavegadorAlmacenamiento } from "../../core/storage.js";
import * as apiPredeterminada from "../../core/api.js";

const CLAVE_BASE = "fisioclara_onboarding_v1";

function crearProgresoVacio(userId, role) {
  return {
    schemaVersion: 1,
    userId,
    role,
    welcome: { status: "pending", snoozedUntil: null, updatedAt: null },
    tours: {},
    guides: {},
    checklist: {},
    updatedAt: null
  };
}

function obtenerMarcaTiempo(valor) {
  const marca = Date.parse(valor || "");
  return Number.isFinite(marca) ? marca : 0;
}

function obtenerMarcaEntrada(entrada) {
  return obtenerMarcaTiempo(
    entrada?.updatedAt ||
      entrada?.completedAt ||
      entrada?.startedAt ||
      entrada?.skippedAt ||
      entrada?.restartedAt ||
      entrada?.dismissedAt
  );
}

function combinarProgreso(local, remoto) {
  const combinado = normalizarProgreso(remoto, remoto.userId, remoto.role);
  const localMarca = obtenerMarcaTiempo(local.updatedAt);
  const remotoMarca = obtenerMarcaTiempo(remoto.updatedAt);
  if (obtenerMarcaTiempo(local.welcome?.updatedAt) >= obtenerMarcaTiempo(remoto.welcome?.updatedAt)) {
    combinado.welcome = structuredClone(local.welcome);
  }

  const clavesTour = new Set([
    ...Object.keys(local.tours || {}),
    ...Object.keys(remoto.tours || {})
  ]);
  combinado.tours = {};
  for (const clave of clavesTour) {
    const localEntrada = local.tours?.[clave];
    const remotoEntrada = remoto.tours?.[clave];
    combinado.tours[clave] = !localEntrada
      ? structuredClone(remotoEntrada)
      : !remotoEntrada || obtenerMarcaEntrada(localEntrada) >= obtenerMarcaEntrada(remotoEntrada)
        ? structuredClone(localEntrada)
        : structuredClone(remotoEntrada);
  }

  const clavesGuia = new Set([
    ...Object.keys(local.guides || {}),
    ...Object.keys(remoto.guides || {})
  ]);
  combinado.guides = {};
  for (const clave of clavesGuia) {
    const localEntrada = local.guides?.[clave];
    const remotoEntrada = remoto.guides?.[clave];
    combinado.guides[clave] = !localEntrada
      ? structuredClone(remotoEntrada)
      : !remotoEntrada || obtenerMarcaTiempo(localEntrada.dismissedAt) >=
        obtenerMarcaTiempo(remotoEntrada.dismissedAt)
        ? structuredClone(localEntrada)
        : structuredClone(remotoEntrada);
  }

  const clavesChecklist = new Set([
    ...Object.keys(local.checklist || {}),
    ...Object.keys(remoto.checklist || {})
  ]);
  combinado.checklist = {};
  for (const clave of clavesChecklist) {
    const localEntrada = local.checklist?.[clave];
    const remotoEntrada = remoto.checklist?.[clave];
    combinado.checklist[clave] = !localEntrada
      ? structuredClone(remotoEntrada)
      : !remotoEntrada || obtenerMarcaTiempo(localEntrada.updatedAt) >=
        obtenerMarcaTiempo(remotoEntrada.updatedAt)
        ? structuredClone(localEntrada)
        : structuredClone(remotoEntrada);
  }

  combinado.updatedAt = new Date(Math.max(localMarca, remotoMarca)).toISOString();
  return combinado;
}

function normalizarProgreso(crudo, userId, role) {
  const limpio = crearProgresoVacio(userId, role);
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return limpio;
  if (crudo.schemaVersion !== 1 || crudo.userId !== userId || crudo.role !== role) return limpio;
  return {
    ...limpio,
    ...crudo,
    welcome: {
      ...limpio.welcome,
      ...(crudo.welcome && typeof crudo.welcome === "object" ? crudo.welcome : {})
    },
    tours: crudo.tours && typeof crudo.tours === "object" && !Array.isArray(crudo.tours)
      ? crudo.tours
      : {},
    guides: crudo.guides && typeof crudo.guides === "object" && !Array.isArray(crudo.guides)
      ? crudo.guides
      : {},
    checklist: crudo.checklist && typeof crudo.checklist === "object" && !Array.isArray(crudo.checklist)
      ? crudo.checklist
      : {}
  };
}

export function crearOnboardingProgressStore({
  storage = obtenerNavegadorAlmacenamiento(),
  api = apiPredeterminada,
  userId,
  role,
  remoteSyncEnabled = true,
  nowProvider = () => Date.now()
} = {}) {
  const clave = `${CLAVE_BASE}:${userId}:${role}`;
  let progreso;
  let revision = 0;
  let loaded = false;
  let serverAvailable = true;
  let queue = Promise.resolve();

  try {
    progreso = normalizarProgreso(JSON.parse(storage.getItem(clave) || "null"), userId, role);
  } catch {
    progreso = crearProgresoVacio(userId, role);
  }

  function guardar() {
    progreso.updatedAt = new Date(nowProvider()).toISOString();
    try {
      storage.setItem(clave, JSON.stringify(progreso));
    } catch {
      // El onboarding se desactiva silenciosamente si el navegador bloquea el almacenamiento.
    }
  }

  function tieneContenido() {
    return progreso.welcome.status !== "pending" ||
      Object.keys(progreso.tours).length > 0 ||
      Object.keys(progreso.guides).length > 0 ||
      Object.keys(progreso.checklist).length > 0;
  }

  function aplicarRemoto(snapshot) {
    if (snapshot?.progress) {
      progreso = normalizarProgreso(snapshot.progress, userId, role);
      revision = Number.isSafeInteger(snapshot.revision) && snapshot.revision > 0
        ? snapshot.revision
        : 0;
      guardar();
    } else {
      revision = 0;
    }
  }

  async function persistir() {
    let snapshot = structuredClone(progreso);
    let intentos = 0;
    while (intentos < 3) {
      intentos += 1;
      try {
        const resultado = await api.guardarRemotoOnboardingProgreso(
          snapshot,
          revision > 0 ? revision : null
        );
        revision = resultado.revision;
        serverAvailable = true;
        return;
      } catch (error) {
        if (error?.status === 409) {
          try {
            const remoto = await api.obtenerRemotoOnboardingProgreso();
            const remotoProgreso = remoto.progress
              ? normalizarProgreso(remoto.progress, userId, role)
              : crearProgresoVacio(userId, role);
            progreso = combinarProgreso(snapshot, remotoProgreso);
            revision = remoto.revision || 0;
            guardar();
            snapshot = structuredClone(progreso);
            continue;
          } catch {
            serverAvailable = false;
            return;
          }
        }
        serverAvailable = false;
        return;
      }
    }
  }

  function guardarYSincronizar() {
    guardar();
    if (!remoteSyncEnabled) return Promise.resolve();
    queue = queue.then(persistir, persistir);
    return queue;
  }

  async function cargar() {
    if (loaded) return progreso;
    if (!remoteSyncEnabled) {
      loaded = true;
      return progreso;
    }
    try {
      const remoto = await api.obtenerRemotoOnboardingProgreso();
      if (remoto.progress) {
        aplicarRemoto(remoto);
      } else if (tieneContenido()) {
        const guardado = await api.guardarRemotoOnboardingProgreso(progreso, null);
        aplicarRemoto(guardado);
      } else {
        revision = 0;
      }
      serverAvailable = true;
    } catch {
      serverAvailable = false;
    } finally {
      loaded = true;
    }
    return progreso;
  }

  function obtenerTour(tourId, version) {
    const tour = progreso.tours[tourId];
    if (!tour || tour.version !== version) return { status: "pending", version };
    return tour;
  }

  function iniciarTour(tourId, version) {
    progreso.tours[tourId] = {
      status: "active",
      version,
      startedAt: new Date(nowProvider()).toISOString(),
      updatedAt: new Date(nowProvider()).toISOString()
    };
    guardarYSincronizar();
  }

  function completarTour(tourId, version) {
    progreso.tours[tourId] = {
      status: "completed",
      version,
      completedAt: new Date(nowProvider()).toISOString(),
      updatedAt: new Date(nowProvider()).toISOString()
    };
    guardarYSincronizar();
  }

  function omitirTour(tourId, version) {
    progreso.tours[tourId] = {
      status: "skipped",
      version,
      skippedAt: new Date(nowProvider()).toISOString(),
      updatedAt: new Date(nowProvider()).toISOString()
    };
    guardarYSincronizar();
  }

  function reiniciarTour(tourId, version) {
    progreso.tours[tourId] = {
      status: "pending",
      version,
      restartedAt: new Date(nowProvider()).toISOString(),
      updatedAt: new Date(nowProvider()).toISOString()
    };
    guardarYSincronizar();
  }

  function marcarBienvenidaIniciada() {
    progreso.welcome.status = "started";
    progreso.welcome.snoozedUntil = null;
    progreso.welcome.updatedAt = new Date(nowProvider()).toISOString();
    guardarYSincronizar();
  }

  function posponerBienvenida(dias = 7) {
    progreso.welcome.status = "snoozed";
    progreso.welcome.snoozedUntil = new Date(nowProvider() + dias * 86_400_000).toISOString();
    progreso.welcome.updatedAt = new Date(nowProvider()).toISOString();
    guardarYSincronizar();
  }

  function omitirBienvenida() {
    progreso.welcome.status = "dismissed";
    progreso.welcome.snoozedUntil = null;
    progreso.welcome.updatedAt = new Date(nowProvider()).toISOString();
    guardarYSincronizar();
  }

  function debeMostrarBienvenida() {
    if (progreso.welcome.status === "dismissed" || progreso.welcome.status === "started") return false;
    if (progreso.welcome.status === "snoozed") {
      return !progreso.welcome.snoozedUntil ||
        Date.parse(progreso.welcome.snoozedUntil) <= nowProvider();
    }
    return true;
  }

  function descartarGuia(guideId) {
    progreso.guides[guideId] = {
      dismissedAt: new Date(nowProvider()).toISOString()
    };
    guardarYSincronizar();
  }

  function estaGuiaDescartada(guideId) {
    return Boolean(progreso.guides[guideId]);
  }

  function actualizarChecklist(itemId, completed) {
    progreso.checklist[itemId] = {
      completed: Boolean(completed),
      updatedAt: new Date(nowProvider()).toISOString()
    };
    guardarYSincronizar();
  }

  async function reiniciarTodo() {
    progreso = crearProgresoVacio(userId, role);
    guardar();
    if (!remoteSyncEnabled) return;
    queue = queue.then(async () => {
      try {
        await api.eliminarRemotoOnboardingProgreso();
        revision = 0;
        serverAvailable = true;
      } catch {
        serverAvailable = false;
      }
    });
    await queue;
  }

  return {
    load: cargar,
    flush: () => queue,
    isLoaded: () => loaded,
    isServerAvailable: () => serverAvailable,
    getProgress: () => JSON.parse(JSON.stringify(progreso)),
    getTour: obtenerTour,
    startTour: iniciarTour,
    completeTour: completarTour,
    skipTour: omitirTour,
    restartTour: reiniciarTour,
    markWelcomeStarted: marcarBienvenidaIniciada,
    snoozeWelcome: posponerBienvenida,
    dismissWelcome: omitirBienvenida,
    shouldShowWelcome: debeMostrarBienvenida,
    dismissGuide: descartarGuia,
    isGuideDismissed: estaGuiaDescartada,
    updateChecklist: actualizarChecklist,
    reset: reiniciarTodo
  };
}
