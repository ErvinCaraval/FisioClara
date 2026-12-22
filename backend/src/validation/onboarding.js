import { verificar, verificarSoloKeys } from "./primitives.js";

const ROLES = new Set(["usuario", "admin"]);
const ESTADOS_BIENVENIDA = new Set(["pending", "started", "snoozed", "dismissed"]);
const ESTADOS_TOUR = new Set(["pending", "active", "completed", "skipped"]);

function esFechaISO(valor) {
  return typeof valor === "string" &&
    /^\d{4}-\d{2}-\d{2}T/.test(valor) &&
    Number.isFinite(Date.parse(valor));
}

function validarFechaOpcional(valor, etiqueta, permitirNulo = true) {
  if (permitirNulo && valor === null) return;
  verificar(esFechaISO(valor), `${etiqueta} debe ser una fecha ISO válida.`);
}

function validarObjeto(valor, etiqueta) {
  verificar(valor && typeof valor === "object" && !Array.isArray(valor), `${etiqueta} debe ser un objeto.`);
}

export function validarOnboardingProgress(progress, expectedUserId, expectedRole) {
  validarObjeto(progress, "El progreso de onboarding");
  verificarSoloKeys(
    progress,
    new Set(["schemaVersion", "userId", "role", "welcome", "tours", "guides", "checklist", "updatedAt"]),
    "progreso de onboarding"
  );
  verificar(progress.schemaVersion === 1, "La versión del progreso de onboarding no es compatible.");
  verificar(progress.userId === expectedUserId, "El progreso de onboarding pertenece a otro usuario.");
  verificar(progress.role === expectedRole && ROLES.has(progress.role), "El rol de onboarding no es válido.");
  validarFechaOpcional(progress.updatedAt, "La fecha de actualización del onboarding", true);

  validarObjeto(progress.welcome, "La bienvenida de onboarding");
  verificarSoloKeys(
    progress.welcome,
    new Set(["status", "snoozedUntil", "updatedAt"]),
    "bienvenida de onboarding"
  );
  verificar(ESTADOS_BIENVENIDA.has(progress.welcome.status), "El estado de bienvenida no es válido.");
  validarFechaOpcional(progress.welcome.snoozedUntil, "La fecha de pausa de bienvenida");
  validarFechaOpcional(progress.welcome.updatedAt, "La fecha de bienvenida");

  validarObjeto(progress.tours, "Los recorridos de onboarding");
  for (const [tourId, tour] of Object.entries(progress.tours)) {
    verificar(tourId.length > 0, "El identificador del recorrido no es válido.");
    validarObjeto(tour, `El recorrido ${tourId}`);
    verificarSoloKeys(
      tour,
      new Set(["status", "version", "startedAt", "completedAt", "skippedAt", "restartedAt", "updatedAt"]),
      `recorrido ${tourId}`
    );
    verificar(ESTADOS_TOUR.has(tour.status), `El estado del recorrido ${tourId} no es válido.`);
    verificar(
      Number.isSafeInteger(tour.version) && tour.version > 0,
      `La versión del recorrido ${tourId} no es válida.`
    );
    for (const clave of ["startedAt", "completedAt", "skippedAt", "restartedAt", "updatedAt"]) {
      if (tour[clave] !== undefined) validarFechaOpcional(tour[clave], `La fecha ${clave} del recorrido ${tourId}`);
    }
  }

  validarObjeto(progress.guides, "Las guías de onboarding");
  for (const [guideId, guide] of Object.entries(progress.guides)) {
    verificar(guideId.length > 0, "El identificador de la guía no es válido.");
    validarObjeto(guide, `La guía ${guideId}`);
    verificarSoloKeys(guide, new Set(["dismissedAt"]), `guía ${guideId}`);
    validarFechaOpcional(guide.dismissedAt, `La fecha de descarte de la guía ${guideId}`);
  }

  validarObjeto(progress.checklist, "El checklist de onboarding");
  for (const [itemId, item] of Object.entries(progress.checklist)) {
    verificar(itemId.length > 0, "El identificador del checklist no es válido.");
    validarObjeto(item, `El elemento ${itemId}`);
    verificarSoloKeys(item, new Set(["completed", "updatedAt"]), `elemento ${itemId}`);
    verificar(typeof item.completed === "boolean", `El estado del elemento ${itemId} no es válido.`);
    validarFechaOpcional(item.updatedAt, `La fecha del elemento ${itemId}`);
  }

  return progress;
}
