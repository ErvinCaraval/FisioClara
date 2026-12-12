export function alternativoIdentificador(elemento, prefix, indice) {
  return typeof elemento.id === "string" && elemento.id ? elemento.id : `${prefix}_${indice + 1}`;
}

export function optionalFecha(valor) {
  return valor === undefined || valor === null || valor === "" ? null : valor;
}

export function esEstadoEfectivamenteVacio(estado) {
  return (
    (estado.categoriasGastos?.length || 0) === 0 &&
    (estado.pacientes?.length || 0) === 0 &&
    (estado.citas?.length || 0) === 0 &&
    (estado.cobros?.length || 0) === 0 &&
    (estado.otrosGastos?.length || 0) === 0 &&
    (estado.periodosFinancieros?.length || 0) === 0 &&
    (estado.gastosRecurrentes?.length || 0) === 0 &&
    (estado.auditoria?.length || 0) === 0 &&
    (estado.servicios?.length || 0) <= 1 &&
    (estado.apartados?.length || 0) <= 1
  );
}

export function isoFecha(valor) {
  return valor instanceof Date ? valor.toISOString().slice(0, 10) : String(valor).slice(0, 10);
}
