import {
  verificar,
  verificarSoloKeys,
  verificarTexto,
  verificarBooleano,
  verificarImporte,
  esSeguroMoneyMonto,
  esValidoISOFecha
} from "./primitives.js";

/**
 * Valida el catálogo de servicios y la lista de pacientes junto con sus servicios asignados.
 * @param {Object} payload Estado completo a validar.
 * @param {Set<string>} servicioIds IDs válidos de servicios.
 * @returns {void}
 * @throws {Error} Error HTTP `400` ante formatos, importes o referencias inválidas.
 */
export function validarPersonas(payload, servicioIds) {
for (const servicio of payload.servicios) {
  verificarSoloKeys(
    servicio,
    new Set(["id", "nombre", "duracionMin", "valor", "recargoDomicilio", "lugar"]),
    "servicios"
  );
  verificarTexto(servicio.id, "El id del servicio", { requerido: true });
  verificarTexto(servicio.nombre, "El nombre del servicio", { requerido: true });
  verificar(/\p{L}/u.test(servicio.nombre), "El nombre del servicio debe incluir letras.");
  verificar(esSeguroMoneyMonto(servicio.valor) && Number(servicio.valor) > 0, `El servicio "${servicio.nombre}" debe tener valor positivo y seguro.`);
  verificarImporte(servicio.recargoDomicilio ?? 0, `Recargo en "${servicio.nombre}"`, { minimo: 0 });
  verificar(
    Number.isInteger(servicio.duracionMin) && servicio.duracionMin > 0 && servicio.duracionMin < 1440,
    `Duración inválida en "${servicio.nombre}".`
  );
  if (servicio.lugar !== undefined) verificarTexto(servicio.lugar, `Lugar en "${servicio.nombre}"`);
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
  verificarTexto(paciente.id, "El id de la persona", { requerido: true });
  verificarTexto(paciente.nombre, "El nombre de la persona", { requerido: true });
  verificar(/\p{L}/u.test(paciente.nombre) && !/\p{N}/u.test(paciente.nombre), "El nombre de la persona debe contener letras y no puede incluir números.");
  for (const clave of ["iniciales", "telefono", "pagador", "direccion", "nota"]) {
    if (paciente[clave] !== undefined) verificarTexto(paciente[clave], `${clave} en persona ${paciente.id}`);
  }
  if (paciente.iniciales !== undefined) {
    verificar(paciente.iniciales.length <= 6, `Las iniciales de la persona ${paciente.id} no pueden exceder 6 caracteres.`);
  }
  if (paciente.telefono !== undefined && paciente.telefono !== "" && paciente.telefono !== "Sin registrar") {
    const digitos = paciente.telefono.replace(/[ ().+-]/g, "");
    verificar(
      /^\+?[0-9 ().-]+$/.test(paciente.telefono) &&
        !paciente.telefono.slice(1).includes("+") &&
        digitos.length >= 7 &&
        digitos.length <= 15,
      `El teléfono de la persona ${paciente.id} no tiene un formato válido.`
    );
  }
  if (paciente.activo !== undefined) verificarBooleano(paciente.activo, `El estado activo de la persona ${paciente.id}`);
  if (paciente.fechaAutorizacion !== undefined && paciente.fechaAutorizacion !== null && paciente.fechaAutorizacion !== "") {
    verificar(esValidoISOFecha(paciente.fechaAutorizacion), `Fecha de autorización inválida en persona ${paciente.id}.`);
  }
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
