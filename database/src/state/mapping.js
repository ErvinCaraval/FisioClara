/**
 * Devuelve el identificador del elemento o genera uno determinista por índice.
 * @param {{id?: string}} elemento Registro del estado.
 * @param {string} prefix Prefijo del identificador alternativo.
 * @param {number} indice Posición base cero dentro de la colección.
 * @returns {string} Identificador estable no vacío.
 */
export function alternativoIdentificador(elemento, prefix, indice) {
  return typeof elemento.id === "string" && elemento.id ? elemento.id : `${prefix}_${indice + 1}`;
}

/**
 * Normaliza fechas opcionales vacías a `null` para columnas SQL `DATE`.
 * @param {string|null|undefined} valor Fecha candidata.
 * @returns {string|null} Fecha original o `null` si está ausente.
 */
export function optionalFecha(valor) {
  return valor === undefined || valor === null || valor === "" ? null : valor;
}

/**
 * Determina si un estado de aplicación carece de movimientos y catálogos personalizados.
 * @param {Object} estado Estado completo de la aplicación.
 * @returns {boolean} `true` cuando el espacio aún no tiene actividad del usuario.
 */
export function esEstadoEfectivamenteVacio(estado) {
  return (
    (estado.categoriasGastos?.length || 0) === 0 &&
    (estado.pacientes?.length || 0) === 0 &&
    (estado.citas?.length || 0) === 0 &&
    (estado.cobros?.length || 0) === 0 &&
    (estado.fuentesIngresos?.length || 0) === 0 &&
    (estado.otrosGastos?.length || 0) === 0 &&
    (estado.periodosFinancieros?.length || 0) === 0 &&
    (estado.gastosRecurrentes?.length || 0) === 0 &&
    (estado.auditoria?.length || 0) === 0 &&
    (estado.servicios?.length || 0) <= 1 &&
    (estado.apartados?.length || 0) <= 1
  );
}

/**
 * Convierte un objeto `Date` o cadena de fecha PostgreSQL al formato `YYYY-MM-DD`.
 * @param {Date|string} valor Valor de fecha devuelto por `pg`.
 * @returns {string} Cadena ISO corta (`YYYY-MM-DD`).
 */
export function isoFecha(valor) {
  return valor instanceof Date ? valor.toISOString().slice(0, 10) : String(valor).slice(0, 10);
}
