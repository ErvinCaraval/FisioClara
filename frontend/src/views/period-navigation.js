import { representarPlantilla } from "../core/templates.js";

export function representarNavegacionPeriodo(rango, configuracion = {}, mostrarHoyBoton = false, ariaLabel = "Navegación del período") {
  return representarPlantilla("periodNavigation", {
    ariaLabel,
    label: rango.label,
    showTodayButton: mostrarHoyBoton
  });
}
