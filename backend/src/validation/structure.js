import { verificar, verificarSoloKeys, verificarUnicoIds } from "./primitives.js";

export function validarPayloadStructure(payload) {
verificar(payload && typeof payload === "object" && !Array.isArray(payload), "El estado debe ser un objeto JSON.");
verificarSoloKeys(
  payload,
  new Set([
    "categoriasGastos", "meta", "config", "servicios", "pacientes", "citas",
    "seriesCitas", "cobros", "otrosGastos", "gastosRecurrentes", "apartados",
    "obligaciones", "auditoria"
  ]),
  "estado"
);

const requeridoArrays = [
  "servicios",
  "pacientes",
  "citas",
  "cobros",
  "otrosGastos",
  "categoriasGastos",
  "apartados",
  "obligaciones",
  "auditoria"
];
for (const clave of requeridoArrays) {
  verificar(
    Array.isArray(payload[clave]) &&
      payload[clave].every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento)),
    `Lista inválida en ${clave}.`
  );
}
verificar(
  payload.obligaciones.length === 0,
  "La lista heredada de obligaciones debe estar vacía; las obligaciones se calculan desde los gastos recurrentes."
);
if (payload.meta !== undefined) {
  verificar(payload.meta && typeof payload.meta === "object" && !Array.isArray(payload.meta), "Metadatos inválidos.");
  verificarSoloKeys(payload.meta, new Set(["hoyISO", "demoDataVersion", "schemaVersion"]), "metadatos");
  for (const clave of ["demoDataVersion", "schemaVersion"]) {
    if (payload.meta[clave] !== undefined) {
      verificar(Number.isInteger(payload.meta[clave]) && payload.meta[clave] > 0, `Valor inválido en metadatos: ${clave}.`);
    }
  }
}
if (payload.config !== undefined) {
  verificar(payload.config && typeof payload.config === "object" && !Array.isArray(payload.config), "Configuración inválida.");
  verificarSoloKeys(
    payload.config,
    new Set(["tipoEmpresa", "recordatorios", "selectorGlobal", "periodicidades"]),
    "configuración"
  );
  verificar(
    payload.config.recordatorios === undefined ||
      (Array.isArray(payload.config.recordatorios) && payload.config.recordatorios.length === 0),
    "Los recordatorios no tienen un modelo activo; no se pueden guardar registros."
  );
  if (payload.config.selectorGlobal !== undefined) {
    verificar(
      payload.config.selectorGlobal &&
        typeof payload.config.selectorGlobal === "object" &&
        !Array.isArray(payload.config.selectorGlobal),
      "Selector global inválido."
    );
    verificarSoloKeys(
      payload.config.selectorGlobal,
      new Set(["opcion", "fechaReferencia"]),
      "selector global"
    );
  }
  if (payload.config.periodicidades !== undefined) {
    verificar(
      payload.config.periodicidades &&
        typeof payload.config.periodicidades === "object" &&
        !Array.isArray(payload.config.periodicidades),
      "Periodicidades inválidas."
    );
    const modules = new Set(["ingresos", "gastos", "apartados", "resumen", "obligaciones"]);
    for (const [modulo, ajustes] of Object.entries(payload.config.periodicidades)) {
      verificar(modules.has(modulo), `Módulo de periodicidad no soportado: ${modulo}.`);
      verificar(ajustes && typeof ajustes === "object" && !Array.isArray(ajustes), `Periodicidad inválida: ${modulo}.`);
      verificarSoloKeys(ajustes, new Set(["nombre", "opcion", "estado", "esLegalMixta"]), `periodicidad ${modulo}`);
    }
  }
}
verificar(
  payload.seriesCitas === undefined ||
    (Array.isArray(payload.seriesCitas) &&
      payload.seriesCitas.every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento))),
  "Lista inválida en seriesCitas."
);
for (const [clave, items] of Object.entries({
  servicios: payload.servicios,
  pacientes: payload.pacientes,
  citas: payload.citas,
  seriesCitas: payload.seriesCitas || [],
  cobros: payload.cobros,
  categoriasGastos: payload.categoriasGastos,
  gastosRecurrentes: payload.gastosRecurrentes || [],
  otrosGastos: payload.otrosGastos,
  apartados: payload.apartados
})) {
  verificarUnicoIds(items, clave);
}

}
