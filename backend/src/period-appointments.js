import { obtenerCitasEnPeriodosCerrados } from "../../shared/financial-periods.js";

export function validarCitasFueraDePeriodosCerrados(estado, citasAnteriores = []) {
  const fechasAnteriores = new Map(
    citasAnteriores.map((cita) => [cita.id, cita.fecha])
  );
  const bloqueos = obtenerCitasEnPeriodosCerrados(
    estado.citas,
    estado.periodosFinancieros
  ).filter(({ cita }) => fechasAnteriores.get(cita.id) !== cita.fecha);
  if (!bloqueos.length) return;

  const { cita, periodo } = bloqueos[0];
  const error = new Error(
    `No se puede guardar la cita del ${cita.fecha}: pertenece al período financiero cerrado "${periodo.etiqueta}".`
  );
  error.statusCode = 409;
  error.code = "APPOINTMENT_IN_CLOSED_PERIOD";
  throw error;
}
