import { validarCitas } from "./validation/appointments.js";
import { validarAuditoria } from "./validation/audit.js";
import { validarGastos } from "./validation/expenses.js";
import { validarPagos } from "./validation/payments.js";
import { validarPersonas } from "./validation/people.js";
import { validarPayloadStructure } from "./validation/structure.js";
import { validarAhorros } from "./validation/savings.js";

export { esValidoISOFecha, esValidoISOFecha as isValidISODate, horaAMinutos, horaAMinutos as timeToMinutes } from "./validation/primitives.js";

export function validarEstadoPayload(payload) {
  validarPayloadStructure(payload);
  const servicioIds = new Set(payload.servicios.map((servicio) => servicio.id));
  const pacienteIds = new Set(payload.pacientes.map((paciente) => paciente.id));
  const recurrenteGastoIds = new Set((payload.gastosRecurrentes || []).map((gasto) => gasto.id));
  const citaSeriesIds = new Set((payload.seriesCitas || []).map((series) => series.id));

  validarPersonas(payload, servicioIds);
  validarCitas(payload, pacienteIds, citaSeriesIds);
  validarPagos(payload);
  validarGastos(payload, recurrenteGastoIds);
  validarAhorros(payload);
  validarAuditoria(payload);
  return payload;
}
