import { verificarSoloKeys } from "./primitives.js";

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
}

}
