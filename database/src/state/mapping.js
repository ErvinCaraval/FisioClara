export function alternativoIdentificador(elemento, prefix, indice) {
  return typeof elemento.id === "string" && elemento.id ? elemento.id : `${prefix}_${indice + 1}`;
}

export function optionalFecha(valor) {
  return valor === undefined || valor === null || valor === "" ? null : valor;
}

export function separarObligacionIdentificador(valor) {
  if (valor === undefined || valor === null || valor === "") {
    return { recurringId: null, occurrenceDate: null };
  }
  if (typeof valor !== "string") {
    throw new TypeError("El vínculo de obligación debe ser texto.");
  }
  const coincidencia = /^obg_(.+)_(\d{4}-\d{2}-\d{2})$/.exec(valor);
  if (!coincidencia) {
    throw new TypeError("El vínculo de obligación debe identificar una recurrencia y una fecha.");
  }
  return { recurringId: coincidencia[1], occurrenceDate: coincidencia[2] };
}

export function esEstadoEfectivamenteVacio(estado) {
  return (
    (estado.categoriasGastos?.length || 0) === 0 &&
    (estado.pacientes?.length || 0) === 0 &&
    (estado.citas?.length || 0) === 0 &&
    (estado.cobros?.length || 0) === 0 &&
    (estado.otrosGastos?.length || 0) === 0 &&
    (estado.gastosRecurrentes?.length || 0) === 0 &&
    (estado.auditoria?.length || 0) === 0 &&
    (estado.servicios?.length || 0) <= 1 &&
    (estado.apartados?.length || 0) <= 1
  );
}

export function isoFecha(valor) {
  return valor instanceof Date ? valor.toISOString().slice(0, 10) : String(valor).slice(0, 10);
}
