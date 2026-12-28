import { HELP_MODAL_CONTEXTS, HELP_VIEWS } from "../config/help-catalog.js";

function isVisible(element) {
  if (!element || !element.isConnected || element.closest("[hidden], .hidden, [aria-hidden='true']")) {
    return false;
  }
  const style = typeof getComputedStyle === "function" ? getComputedStyle(element) : null;
  if (style && (style.display === "none" || style.visibility === "hidden")) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function getHelpSelector(item, isMobile = false) {
  if (item?.selectors && !Array.isArray(item.selectors)) {
    return item.selectors[isMobile ? "mobile" : "desktop"] || item.selectors.default || "";
  }
  return item?.selector || item?.selectors?.[0] || "";
}

function currentRoute(root, role) {
  if (role === "admin") return "admin";
  return root.querySelector(".nav-item[aria-current='page']")?.getAttribute("data-tab") || "hoy";
}

function currentSubtab(root, route) {
  if (route === "agenda") {
    return root.querySelector("[data-ag-tab][aria-selected='true']")?.getAttribute("data-ag-tab") || "citas";
  }
  if (route === "dinero") {
    return root.querySelector("[data-din-tab][aria-selected='true']")?.getAttribute("data-din-tab") || "ingresos";
  }
  return "";
}

function findModalContext(root) {
  const periodDialog = root.querySelector(".period-config-dialog[open]");
  if (periodDialog) {
    return HELP_MODAL_CONTEXTS.find((context) => context.id === "modal.periodo") || null;
  }

  const backdrop = root.querySelector("#modalBackdrop");
  if (!backdrop || backdrop.classList.contains("hidden")) return null;
  const panel = backdrop.querySelector("#modalSheet") || root.querySelector("#modalSheet");
  if (!panel) return null;
  return HELP_MODAL_CONTEXTS.find((context) =>
    context.selectors.some((selector) => panel.querySelector(selector))
  ) || null;
}

export function resolverContextoAyuda({
  root = globalThis.document,
  role = "usuario",
  state = {}
} = {}) {
  if (!root?.querySelector) return null;
  const route = currentRoute(root, role);
  const subtab = currentSubtab(root, route);
  const view = HELP_VIEWS.find((item) =>
    item.route === route && (item.subtab || "") === subtab
  ) || HELP_VIEWS.find((item) => item.route === route && !item.subtab) || HELP_VIEWS[0];
  const modal = findModalContext(root);
  const context = { root, state, role, view, modal };
  const isMobile = typeof globalThis.matchMedia === "function"
    ? globalThis.matchMedia("(max-width: 767px)").matches
    : false;
  const source = modal || view;
  const elements = (source.elements || []).filter((item) => {
    const selector = getHelpSelector(item, isMobile);
    return selector && isVisible(root.querySelector(selector));
  });
  const stateMessage = source.stateMessage?.(context) || view.stateMessage?.(context) || "";

  return {
    id: source.id,
    viewId: view.id,
    modalId: modal?.id || "",
    section: view.section,
    subsection: modal?.title || view.subsection || "",
    title: source.title,
    description: source.description,
    instructions: source.instructions || view.instructions,
    elements,
    tours: source.tours || view.tours || [],
    stateMessage
  };
}
