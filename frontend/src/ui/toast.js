let toastTimer = null;

/**
 * Muestra una notificación temporal accesible en la región `aria-live="polite"`.
 * @param {string} mensaje Texto a anunciar y mostrar en pantalla.
 * @returns {void}
 */
export function mostrarToast(mensaje) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = "";
  window.requestAnimationFrame(() => {
    el.textContent = mensaje;
  });
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
}
