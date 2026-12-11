import { verificar, verificarSoloKeys, esSeguroMoneyMonto } from "./primitives.js";

export function validarPersonas(payload, servicioIds) {
for (const servicio of payload.servicios) {
  verificarSoloKeys(
    servicio,
    new Set(["id", "nombre", "duracionMin", "valor", "recargoDomicilio", "lugar"]),
    "servicios"
  );
  verificar(typeof servicio.id === "string" && servicio.id.trim(), "Todo servicio debe tener id.");
  verificar(typeof servicio.nombre === "string" && servicio.nombre.trim(), "Todo servicio debe tener nombre.");
  verificar(esSeguroMoneyMonto(servicio.valor) && Number(servicio.valor) > 0, `El servicio "${servicio.nombre}" debe tener valor positivo y seguro.`);
  verificar(esSeguroMoneyMonto(servicio.recargoDomicilio ?? 0), `Recargo inválido en "${servicio.nombre}".`);
  verificar(Number(servicio.duracionMin) > 0 && Number(servicio.duracionMin) < 1440, `Duración inválida en "${servicio.nombre}".`);
}

for (const paciente of payload.pacientes) {
  verificarSoloKeys(
    paciente,
    new Set([
      "id", "nombre", "iniciales", "telefono", "pagador", "direccion", "nota",
      "activo", "fechaAutorizacion", "servicioIds"
    ]),
    "personas"
  );
  verificar(typeof paciente.id === "string" && paciente.id.trim(), "Toda persona debe tener id.");
  verificar(typeof paciente.nombre === "string" && paciente.nombre.trim(), "Toda persona debe tener nombre.");
  if (paciente.servicioIds !== undefined) {
    verificar(Array.isArray(paciente.servicioIds), `Lista de servicios inválida en paciente ${paciente.id}.`);
    verificar(
      new Set(paciente.servicioIds).size === paciente.servicioIds.length,
      `Hay servicios duplicados en paciente ${paciente.id}.`
    );
    for (const servicioIdentificador of paciente.servicioIds) {
      verificar(typeof servicioIdentificador === "string" && servicioIdentificador.trim(), `Id de servicio inválido en paciente ${paciente.id}.`);
      verificar(servicioIds.has(servicioIdentificador), `Servicio inexistente en paciente ${paciente.id}: ${servicioIdentificador}.`);
    }
  }
}

}
