import { verificarSoloKeys, verificarTexto, verificar, esValidoISOFecha } from "./primitives.js";

function esFechaHoraAuditoriaValida(valor) {
  const coincidencia = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)$/.exec(valor);
  return Boolean(coincidencia && esValidoISOFecha(coincidencia[1]));
}

/**
 * Valida las categorías de gastos (estructura de claves) y los registros de auditoría.
 * @param {Object} payload Estado completo a validar.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si algún registro de auditoría es inválido.
 */
export function validarAuditoria(payload) {
for (const categoria of payload.categoriasGastos) {
  verificarSoloKeys(categoria, new Set(["id", "nombre", "frecuencia", "tipo"]), "categorías de gastos");
}
for (const auditoria of payload.auditoria) {
  verificarSoloKeys(
    auditoria,
    new Set(["id", "fechaHora", "usuario", "accion", "detalle", "anterior", "nuevo"]),
    "auditoría"
  );
  if (auditoria.id !== undefined) verificarTexto(auditoria.id, "El id de auditoría", { requerido: true });
  verificar(
    typeof auditoria.fechaHora === "string" && auditoria.fechaHora.trim().length > 0,
    "La fecha de auditoría es obligatoria."
  );
  verificarTexto(auditoria.fechaHora, "La fecha de auditoría", { requerido: true });
  verificar(
    esFechaHoraAuditoriaValida(auditoria.fechaHora),
    "La fecha de auditoría debe tener el formato válido YYYY-MM-DD HH:mm."
  );
  for (const clave of ["usuario", "accion", "detalle", "anterior", "nuevo"]) {
    if (auditoria[clave] !== undefined) verificarTexto(auditoria[clave], `${clave} en auditoría`);
  }
}

}
