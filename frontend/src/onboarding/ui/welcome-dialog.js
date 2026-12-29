import { crearFocusManager } from "../core/focus-manager.js";

function crearBoton(texto, clase) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = clase;
  boton.textContent = texto;
  return boton;
}

export function crearWelcomeDialog({
  root,
  role,
  onStart,
  onSnooze,
  onDismiss
}) {
  const esAdmin = ["admin", "super_admin"].includes(role);
  const backdrop = document.createElement("div");
  backdrop.className = "onboarding-welcome-backdrop";

  const dialog = document.createElement("section");
  dialog.className = "onboarding-welcome";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "onboardingWelcomeTitle");
  dialog.setAttribute("aria-describedby", "onboardingWelcomeDescription");
  dialog.tabIndex = -1;

  const eyebrow = document.createElement("span");
  eyebrow.className = "onboarding-eyebrow";
  eyebrow.textContent = esAdmin ? "CONSOLA DE ADMINISTRACIÓN" : "BIENVENIDA A FISIOCLARA";

  const title = document.createElement("h2");
  title.id = "onboardingWelcomeTitle";
  title.textContent = esAdmin
    ? "Controla accesos con confianza"
    : "Tu agenda y tus números, juntos";

  const description = document.createElement("p");
  description.id = "onboardingWelcomeDescription";
  description.textContent = esAdmin
    ? "Verás cómo revisar cuentas, aprobar accesos y consultar historiales sin modificar datos."
    : "Te mostraremos cómo organizar citas, registrar cobros y entender tus resultados sin complicarte.";

  const actions = document.createElement("div");
  actions.className = "onboarding-welcome-actions";
  const start = crearBoton("Comenzar recorrido", "btn-sm btn-primary");
  const snooze = crearBoton("Recordármelo después", "btn-sm btn-soft");
  const dismiss = crearBoton("Omitir", "btn-sm btn-ghost");
  actions.append(start, snooze, dismiss);

  dialog.append(eyebrow, title, description, actions);
  backdrop.append(dialog);
  root.append(backdrop);

  let cerrado = false;
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    focusManager.destroy();
    backdrop.remove();
  };

  start.addEventListener("click", () => {
    cerrar();
    onStart?.();
  });
  snooze.addEventListener("click", () => {
    cerrar();
    onSnooze?.();
  });
  dismiss.addEventListener("click", () => {
    cerrar();
    onDismiss?.();
  });

  const focusManager = crearFocusManager(dialog, {
    initialFocusSelector: ".btn-primary",
    onEscape: () => {
      cerrar();
      onSnooze?.();
    }
  });

  return {
    close: cerrar
  };
}
