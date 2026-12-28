import { abrirCitaModal } from "./appointments.js";
import { abrirRespaldoModal as abrirRespaldoPanel } from "./backup.js";
import {
  abrirCategoriaGastoEditor,
  abrirCategoriasGastosModal as abrirCategoriaManagerModal
} from "./categories.js";
import {
  abrirGastoRecurrenteModal,
  abrirOtroGastoModal,
  abrirRegistrarGastoModal
} from "./expenses.js";
import {
  abrirDevolucionModal,
  abrirIngresoModal as abrirIngresoPanel
} from "./income.js";
import { abrirIngresoManualModal } from "./manual-income.js";
import { abrirFuentesIngresosModal } from "./income-sources.js";
import {
  abrirConfirmarEliminarPersonaModal,
  abrirPersonaModal
} from "./people.js";
import {
  abrirApartadoModal as abrirAhorrosReglaModal,
  abrirAporteApartadoModal as abrirAhorrosReglaContributionModal
} from "./savings.js";
import { abrirServicioModal } from "./services.js";

/**
 * Construye la fachada de acciones de apertura para todos los modales de la aplicación.
 * @param {{onRender: Function}} opciones Callback para refrescar la vista principal tras guardar.
 * @returns {Object} Métodos para abrir cada modal de dominio.
 */
export function crearModalActions({ onRender: alRepresentar }) {
  const abrirPersona = (personaIdentificador, alGuardadoRetrollamada, opciones = {}) =>
    abrirPersonaModal(personaIdentificador, alGuardadoRetrollamada, { onRender: alRepresentar, ...opciones });

  const abrirCita = (citaIdentificador, predeterminadoFecha) =>
    abrirCitaModal(citaIdentificador, predeterminadoFecha, {
      onRender: alRepresentar,
      onCreatePerson: (despuesGuardar) => abrirPersona(null, despuesGuardar, { stack: true })
    });

  return {
    openCitaModal: abrirCita,
    openPersonaModal: abrirPersona,
    openConfirmDeletePersonaModal: (identificador) => abrirConfirmarEliminarPersonaModal(identificador, { onRender: alRepresentar }),
    openServicioModal: (identificador) => abrirServicioModal(identificador, { onRender: alRepresentar }),
    openIngresoModal: (citaIdentificador, cobroIdentificador, periodContext = null) =>
      abrirIngresoPanel(citaIdentificador, cobroIdentificador, {
        onRender: alRepresentar,
        periodContext,
        onOpenCita: (destinoCitaIdentificador) => abrirCita(destinoCitaIdentificador)
      }),
    openManualIncomeModal: (cobroIdentificador = null, periodContext = null) =>
      abrirIngresoManualModal(cobroIdentificador, { onRender: alRepresentar, periodContext }),
    openIncomeSourcesModal: () => abrirFuentesIngresosModal({ onRender: alRepresentar }),
    openDevolucionModal: (cobroIdentificador) => abrirDevolucionModal(cobroIdentificador, { onRender: alRepresentar }),
    openRegistrarGastoModal: (periodContext = null, initialCategory = "") =>
      abrirRegistrarGastoModal({ onRender: alRepresentar, periodContext, initialCategory }),
    openOtroGastoModal: (identificador, periodContext = null, options = {}) =>
      abrirOtroGastoModal(identificador, { onRender: alRepresentar, periodContext, ...options }),
    openGastoRecurrenteModal: (identificador, periodContext = null) =>
      abrirGastoRecurrenteModal(identificador, { onRender: alRepresentar, periodContext }),
    openCategoriasGastosModal: () => abrirCategoriaManagerModal({ onRender: alRepresentar }),
    openExpenseCategoryModal: (afterSave) =>
      abrirCategoriaGastoEditor(null, { onRender: alRepresentar, afterSave }),
    openApartadoModal: (identificador, opciones = {}) =>
      abrirAhorrosReglaModal(identificador, { ...opciones, onRender: alRepresentar }),
    openAporteApartadoModal: (identificador) => abrirAhorrosReglaContributionModal(identificador, { onRender: alRepresentar }),
    openBackupModal: () => abrirRespaldoPanel({ onRender: alRepresentar })
  };
}
