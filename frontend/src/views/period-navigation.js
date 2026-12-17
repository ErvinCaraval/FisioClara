import { representarPlantilla } from "../core/templates.js";

/**
 * Renderiza la barra compartida de navegación anterior / etiqueta / hoy / siguiente para períodos.
 * @param {{label: string}} rango Rango resuelto del período actual.
 * @param {object} [configuracion] Configuración de período (reservada para compatibilidad).
 * @param {boolean} [mostrarHoyBoton] Muestra el botón de salto rápido a hoy cuando el rango no lo incluye.
 * @param {string} [ariaLabel] Etiqueta accesible de la barra de navegación.
 * @returns {string} HTML de la barra de navegación de período.
 */
export function representarNavegacionPeriodo(rango, configuracion = {}, mostrarHoyBoton = false, ariaLabel = "Navegación del período") {
  return representarPlantilla("periodNavigation", {
    ariaLabel,
    label: rango.label,
    showTodayButton: mostrarHoyBoton
  });
}
