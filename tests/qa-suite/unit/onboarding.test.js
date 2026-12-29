import test from "node:test";
import assert from "node:assert/strict";

import { crearOnboardingProgressStore } from "../../../frontend/src/onboarding/core/progress-store.js";
import { CHECKLIST } from "../../../frontend/src/onboarding/config/checklist.js";
import { obtenerTour, obtenerTours } from "../../../frontend/src/onboarding/config/tours.js";
import { validarOnboardingProgress } from "../../../backend/src/validation/onboarding.js";

function crearStorage() {
  const datos = new Map();
  return {
    getItem: (clave) => datos.get(clave) ?? null,
    setItem: (clave, valor) => datos.set(clave, String(valor))
  };
}

function progresoValido(userId = 14, role = "usuario") {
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

test("onboarding guarda progreso separado por usuario y rol", async () => {
  const storage = crearStorage();
  const usuario = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "usuario",
    nowProvider: () => Date.parse("2026-12-21T12:00:00Z")
  });
  const admin = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "admin",
    nowProvider: () => Date.parse("2026-12-21T12:00:00Z")
  });

  usuario.completeTour("resumen", 1);
  await usuario.flush();
  assert.equal(usuario.getTour("resumen", 1).status, "completed");
  assert.equal(admin.getTour("resumen", 1).status, "pending");
});

test("onboarding sincroniza el recorrido aunque la bienvenida siga pendiente", async () => {
  const userId = 14;
  const role = "usuario";
  let savedProgress = null;
  const store = crearOnboardingProgressStore({
    storage: crearStorage(),
    userId,
    role,
    api: {
      obtenerRemotoOnboardingProgreso: async () => ({
        progress: null,
        revision: 0,
        updatedAt: null
      }),
      guardarRemotoOnboardingProgreso: async (progress) => {
        validarOnboardingProgress(progress, userId, role);
        savedProgress = progress;
        return { progress, revision: 1, updatedAt: progress.updatedAt };
      },
      eliminarRemotoOnboardingProgreso: async () => {}
    }
  });

  await store.load();
  store.startTour("resumen", 1);
  await store.flush();

  assert.equal(store.isServerAvailable(), true);
  assert.equal(savedProgress?.welcome.updatedAt, null);
  assert.equal(savedProgress?.tours.resumen.status, "active");
});

test("onboarding vuelve a mostrar un tour cuando cambia su versión", async () => {
  const storage = crearStorage();
  const store = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "usuario",
    nowProvider: () => Date.parse("2026-12-21T12:00:00Z")
  });

  store.completeTour("agenda", 1);
  await store.flush();
  assert.equal(store.getTour("agenda", 1).status, "completed");
  assert.equal(store.getTour("agenda", 2).status, "pending");
});

test("onboarding pospone la bienvenida y permite descartarla", async () => {
  let ahora = Date.parse("2026-12-21T12:00:00Z");
  const store = crearOnboardingProgressStore({
    storage: crearStorage(),
    userId: 14,
    role: "usuario",
    nowProvider: () => ahora
  });

  assert.equal(store.shouldShowWelcome(), true);
  store.snoozeWelcome(7);
  await store.flush();
  assert.equal(store.shouldShowWelcome(), false);
  ahora += 8 * 86_400_000;
  assert.equal(store.shouldShowWelcome(), true);

  store.dismissWelcome();
  await store.flush();
  assert.equal(store.shouldShowWelcome(), false);
});

test("onboarding conserva guías descartadas y reinicia el progreso", async () => {
  const store = crearOnboardingProgressStore({
    storage: crearStorage(),
    userId: 14,
    role: "usuario",
    nowProvider: () => Date.parse("2026-12-21T12:00:00Z")
  });

  store.dismissGuide("crear-servicio");
  await store.flush();
  assert.equal(store.isGuideDismissed("crear-servicio"), true);
  await store.reset();
  assert.equal(store.isGuideDismissed("crear-servicio"), false);
});

test("configuración de tours incluye recorridos de usuario y administrador", () => {
  assert.deepEqual(
    obtenerTours("usuario").map((tour) => tour.id),
    [
      "configurar-diezmo",
      "resumen",
      "primer-periodo",
      "periodo-personalizado",
      "agenda-citas",
      "integrar-google-calendar",
      "agenda-personas",
      "agenda-servicios",
      "dinero-ingresos",
      "dinero-gastos",
      "dinero-registrar-gasto",
      "dinero-apartados",
      "dinero-resumen",
      "dinero-proyecciones",
      "historial",
      "periodo-dialogo",
      "agenda-editar-citas",
      "agenda-editar-personas",
      "agenda-editar-servicios",
      "dinero-cobros-devoluciones",
      "dinero-programar-gastos",
      "dinero-editar-gastos",
      "dinero-aportes",
      "cierre-historial-seguro",
      "cuenta-respaldo-seguro"
    ]
  );
  assert.deepEqual(
    obtenerTours("admin").map((tour) => tour.id),
    ["administracion"]
  );
});

test("primeros pasos incluye cómo crear un período personalizado", () => {
  assert.deepEqual(
    CHECKLIST.map(({ id }) => id),
    [
      "periodo-personalizado",
      "servicio",
      "paciente",
      "cita",
      "ingreso",
      "gastos-configuracion",
      "gasto",
      "diezmo",
      "apartados",
      "periodo"
    ]
  );
  assert.equal(CHECKLIST[0].tourId, "periodo-personalizado");
  assert.equal(CHECKLIST[1].tourId, "agenda-servicios");
  assert.deepEqual(
    CHECKLIST.map(({ tourId }) => tourId),
    [
      "periodo-personalizado",
      "agenda-servicios",
      "agenda-personas",
      "agenda-citas",
      "dinero-ingresos",
      "dinero-gastos",
      "dinero-registrar-gasto",
      "configurar-diezmo",
      "dinero-apartados",
      "primer-periodo"
    ]
  );
  assert.equal(CHECKLIST[5].tourId, "dinero-gastos");
  assert.notEqual(CHECKLIST[5].tourId, CHECKLIST[6].tourId);
  assert.equal(CHECKLIST[7].tourId, "configurar-diezmo");
  assert.equal(CHECKLIST[8].tourId, "dinero-apartados");
  const item = CHECKLIST.find(({ id }) => id === "periodo-personalizado");
  assert.equal(item?.label, "Resumen · Elegir fechas del período");
  assert.equal(item?.tourId, "periodo-personalizado");
  assert.equal(
    item?.completed({ config: { selectorGlobal: { modoPeriodo: "rango" } } }),
    true
  );
  assert.equal(
    item?.completed({ config: { selectorGlobal: { modoPeriodo: "calendario" } } }),
    false
  );

  const diezmo = CHECKLIST.find(({ id }) => id === "diezmo");
  assert.equal(
    diezmo?.completed({ apartados: [{ id: "apa_diezmo", tipo: "porcentaje", valor: 10 }] }),
    true
  );
  assert.equal(
    CHECKLIST.find(({ id }) => id === "gastos-configuracion")?.completed({
      categoriasGastos: [{ nombre: "Arriendo" }]
    }),
    true
  );
});

test("los recorridos de primeros pasos no dependen de datos existentes", () => {
  const citas = obtenerTour("usuario", "agenda-citas");
  assert.equal(citas?.steps[0].subtab, "citas");
  assert.ok(citas?.steps.some(
    (step) => step.selector === "#citRecInterval" && step.openSelector === "#citRepetir"
  ));
  assert.ok(citas?.steps.some((step) => step.selector === "#citRecPaymentScope" && step.example));
  assert.ok(citas?.steps.some((step) => step.selector === ".agenda-appointments" && step.example));

  const personas = obtenerTour("usuario", "agenda-personas");
  assert.ok(personas?.steps.some((step) => step.selector === "#npIni"));
  assert.ok(personas?.steps.some((step) => step.title === "Estado activo" && step.example));
  assert.ok(personas?.steps.some((step) => step.title === "Protege la eliminación" && step.example));

  const registrarGasto = obtenerTour("usuario", "dinero-registrar-gasto");
  assert.equal(registrarGasto?.steps[0].subtab, "gastos");
  assert.ok(registrarGasto?.steps.slice(1).every((step) => step.example));

  const configurarGastos = obtenerTour("usuario", "dinero-gastos");
  assert.ok(configurarGastos?.steps.some(
    (step) => step.selector === "#btnProgramarGasto" && step.example
  ));
  assert.ok(configurarGastos?.steps.some(
    (step) => step.selector === ".expense-schedules" && step.example
  ));

  const proyecciones = obtenerTour("usuario", "dinero-proyecciones");
  assert.ok(proyecciones?.steps.slice(2).every(
    (step) => step.selector === ".projection-controls" && step.example
  ));

  const historial = obtenerTour("usuario", "historial");
  assert.ok(historial?.steps.slice(1).every(
    (step) => step.selector === ".history-page" && step.example
  ));
  assert.ok(historial?.steps.some((step) => step.title === "Descargar o eliminar un período"));

  const apartados = obtenerTour("usuario", "dinero-apartados");
  assert.ok(apartados?.steps.at(-1)?.example);
  assert.ok(apartados?.steps.some((step) => step.title === "Registra solo el aporte que realmente hiciste"));

  const resumen = obtenerTour("usuario", "resumen");
  assert.ok(resumen?.steps.some((step) => step.selector === "#btnModalRestoreJson"));
  assert.ok(resumen?.steps.some((step) => step.selector === "#btnModalResetData"));
  assert.ok(resumen?.steps.some(
    (step) => step.selector === '[data-tour-target="logout"]'
  ));
});

test("onboarding usa el servidor como fuente y conserva caché local como fallback", async () => {
  const storage = crearStorage();
  const serverProgress = progresoValido();
  serverProgress.tours.resumen = {
    status: "completed",
    version: 1,
    completedAt: "2026-12-21T12:00:00.000Z",
    updatedAt: "2026-12-21T12:00:00.000Z"
  };
  const serverStore = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "usuario",
    nowProvider: () => Date.parse("2026-12-21T12:00:00Z"),
    api: {
      obtenerRemotoOnboardingProgreso: async () => ({
        progress: serverProgress,
        revision: 3,
        updatedAt: "2026-12-21T12:00:00.000Z"
      }),
      guardarRemotoOnboardingProgreso: async () => {
        throw new Error("No debe guardar durante la carga.");
      },
      eliminarRemotoOnboardingProgreso: async () => {}
    }
  });

  await serverStore.load();
  assert.equal(serverStore.getTour("resumen", 1).status, "completed");
  assert.equal(serverStore.isServerAvailable(), true);

  const offlineStore = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "usuario",
    api: {
      obtenerRemotoOnboardingProgreso: async () => {
        throw new Error("Sin conexión");
      },
      guardarRemotoOnboardingProgreso: async () => {},
      eliminarRemotoOnboardingProgreso: async () => {}
    }
  });
  await offlineStore.load();
  assert.equal(offlineStore.getTour("resumen", 1).status, "completed");
  assert.equal(offlineStore.isServerAvailable(), false);
});

test("onboarding fusiona progreso después de un conflicto optimista", async () => {
  const storage = crearStorage();
  let revision = 1;
  let saveCalls = 0;
  let remoteProgress = progresoValido();
  remoteProgress.tours.agenda = {
    status: "completed",
    version: 1,
    completedAt: "2026-12-21T12:00:00.000Z",
    updatedAt: "2026-12-21T12:00:00.000Z"
  };
  const store = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "usuario",
    nowProvider: () => Date.parse("2026-12-21T12:01:00Z"),
    api: {
      obtenerRemotoOnboardingProgreso: async () => ({
        progress: remoteProgress,
        revision,
        updatedAt: "2026-12-21T12:00:00.000Z"
      }),
      guardarRemotoOnboardingProgreso: async (progress, expectedRevision) => {
        saveCalls += 1;
        if (saveCalls === 1) {
          const error = new Error("Conflicto");
          error.status = 409;
          error.data = { currentRevision: 2 };
          revision = 2;
          throw error;
        }
        assert.equal(expectedRevision, 2);
        remoteProgress = structuredClone(progress);
        revision = 3;
        return {
          progress: remoteProgress,
          revision,
          updatedAt: "2026-12-21T12:01:00.000Z"
        };
      },
      eliminarRemotoOnboardingProgreso: async () => {}
    }
  });

  await store.load();
  store.completeTour("resumen", 1);
  await store.flush();

  assert.equal(saveCalls, 2);
  assert.equal(remoteProgress.tours.resumen.status, "completed");
  assert.equal(remoteProgress.tours.agenda.status, "completed");
});

test("onboarding usa revisión null al crear el primer progreso", async () => {
  const storage = crearStorage();
  let expectedRevision;
  const store = crearOnboardingProgressStore({
    storage,
    userId: 14,
    role: "usuario",
    nowProvider: () => Date.parse("2026-12-21T12:00:00Z"),
    api: {
      obtenerRemotoOnboardingProgreso: async () => ({
        progress: null,
        revision: 0,
        updatedAt: null
      }),
      guardarRemotoOnboardingProgreso: async (progress, revision) => {
        expectedRevision = revision;
        return {
          progress,
          revision: 1,
          updatedAt: "2026-12-21T12:00:00.000Z"
        };
      },
      eliminarRemotoOnboardingProgreso: async () => {}
    }
  });

  await store.load();
  store.completeTour("resumen", 1);
  await store.flush();

  assert.equal(expectedRevision, null);
});
