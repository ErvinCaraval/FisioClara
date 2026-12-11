import { abrirCitaModal } from "./appointments.js";
import { abrirRespaldoModal as abrirRespaldoPanel } from "./backup.js";
import { abrirCategoriasGastosModal as abrirCategoriaManagerModal } from "./categories.js";
import {
  abrirGastoRecurrenteModal,
  abrirOtroGastoModal,
  abrirRegistrarGastoModal
} from "./expenses.js";
import {
  abrirDevolucionModal,
  abrirIngresoModal as abrirIngresoPanel
} from "./income.js";
import {
  abrirConfirmarEliminarPersonaModal,
  abrirPersonaModal
} from "./people.js";
import {
  abrirApartadoModal as abrirAhorrosReglaModal,
  abrirAporteApartadoModal as abrirAhorrosReglaContributionModal
} from "./savings.js";
import { abrirServicioModal } from "./services.js";

export function crearModalActions({ onRender: alRepresentar }) {
  const abrirPersona = (personaIdentificador, alGuardadoRetrollamada) =>
    abrirPersonaModal(personaIdentificador, alGuardadoRetrollamada, { onRender: alRepresentar });

  const abrirCita = (citaIdentificador, predeterminadoFecha) =>
    abrirCitaModal(citaIdentificador, predeterminadoFecha, {
      onRender: alRepresentar,
      onCreatePerson: (despuesGuardar) => abrirPersona(null, despuesGuardar)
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
    openDevolucionModal: (cobroIdentificador) => abrirDevolucionModal(cobroIdentificador, { onRender: alRepresentar }),
    openRegistrarGastoModal: (periodContext = null) =>
      abrirRegistrarGastoModal({ onRender: alRepresentar, periodContext }),
    openOtroGastoModal: (identificador, periodContext = null) =>
      abrirOtroGastoModal(identificador, { onRender: alRepresentar, periodContext }),
    openGastoRecurrenteModal: (identificador) => abrirGastoRecurrenteModal(identificador, { onRender: alRepresentar }),
    openCategoriasGastosModal: () => abrirCategoriaManagerModal({ onRender: alRepresentar }),
    openApartadoModal: (identificador) => abrirAhorrosReglaModal(identificador, { onRender: alRepresentar }),
    openAporteApartadoModal: (identificador) => abrirAhorrosReglaContributionModal(identificador, { onRender: alRepresentar }),
    openBackupModal: () => abrirRespaldoPanel({ onRender: alRepresentar })
  };
}
