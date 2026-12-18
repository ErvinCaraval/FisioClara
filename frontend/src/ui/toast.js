let toastTimer = null;

/**
 * Muestra una notificación temporal accesible en la región `aria-live="polite"`.
 * @param {string} mensaje Texto a anunciar y mostrar en pantalla.
 * @returns {void}
 */
export function mostrarToast(mensaje, { duration = 2500, variant = "default" } = {}) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = "";
  window.requestAnimationFrame(() => {
    el.textContent = mensaje;
  });
  el.classList.toggle("toast-period", variant === "period");
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add("hidden");
    el.classList.remove("toast-period");
  }, duration);
}
