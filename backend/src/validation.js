import { validarCitas } from "./validation/appointments.js";
import { validarAuditoria } from "./validation/audit.js";
import { validarGastos } from "./validation/expenses.js";
import { validarFuentesIngresos } from "./validation/income-sources.js";
import { validarPagos } from "./validation/payments.js";
import { validarPersonas } from "./validation/people.js";
import { validarPayloadStructure } from "./validation/structure.js";
import { validarAhorros } from "./validation/savings.js";

export { esValidoISOFecha, esValidoISOFecha as isValidISODate, horaAMinutos, horaAMinutos as timeToMinutes } from "./validation/primitives.js";

/**
 * Valida integralmente la estructura, tipos y reglas referenciales del estado enviado al servidor.
 * @param {Object} payload Instantánea completa del estado a persistir.
 * @returns {Object} El mismo payload validado.
 * @throws {Error} Error HTTP `400` ante cualquier campo inválido o incoherencia referencial.
 */
export function validarEstadoPayload(payload) {
  validarPayloadStructure(payload);
  const servicioIds = new Set(payload.servicios.map((servicio) => servicio.id));
  const pacienteIds = new Set(payload.pacientes.map((paciente) => paciente.id));
  const citaSeriesIds = new Set((payload.seriesCitas || []).map((series) => series.id));

  validarPersonas(payload, servicioIds);
  validarCitas(payload, pacienteIds, citaSeriesIds);
  validarFuentesIngresos(payload);
  validarPagos(payload);
  validarGastos(payload);
  validarAhorros(payload);
  validarAuditoria(payload);
  return payload;
}
