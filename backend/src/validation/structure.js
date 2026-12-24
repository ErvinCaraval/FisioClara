import {
  verificar,
  verificarSoloKeys,
  verificarUnicoIds,
  verificarTexto,
  verificarBooleano,
  esValidoISOFecha
} from "./primitives.js";

const OPCIONES_PERIODO = new Set(["1d", "7d", "15d", "1m", "3m", "6m", "1y"]);
const MODOS_PERIODO = new Set(["calendario", "anclado", "rango"]);
const CLAVES_AJUSTE_PERIODO = new Set([
  "modoPeriodo", "intervalo", "fechaAncla", "customStart", "customEnd"
]);
const CLAVES_PERIODO = new Set([
  "opcion", "modoPeriodo", "intervalo", "fechaAncla", "customStart", "customEnd"
]);

function validarAjustesPorPeriodo(ajustes, etiqueta) {
  verificar(ajustes && typeof ajustes === "object" && !Array.isArray(ajustes), `Ajustes por período inválidos: ${etiqueta}.`);
  for (const [opcion, configuracion] of Object.entries(ajustes)) {
    verificar(OPCIONES_PERIODO.has(opcion), `Opción de ajuste inválida: ${etiqueta}/${opcion}.`);
    verificar(
      configuracion && typeof configuracion === "object" && !Array.isArray(configuracion),
      `Configuración de ajuste inválida: ${etiqueta}/${opcion}.`
    );
    verificarSoloKeys(configuracion, CLAVES_AJUSTE_PERIODO, `ajuste ${etiqueta}/${opcion}`);
    validarConfiguracionPeriodo(configuracion, `ajuste ${etiqueta}/${opcion}`);
  }
}

function validarPeriodoActivo(configuracion, etiqueta) {
  const ajusteActivo = configuracion.ajustesPorPeriodo?.[configuracion.opcion];
  if (!ajusteActivo) return;
  for (const clave of CLAVES_AJUSTE_PERIODO) {
    const valorActivo = configuracion[clave] ?? (clave === "modoPeriodo" ? "calendario" : clave === "intervalo" ? 1 : null);
    const valorGuardado =
      ajusteActivo[clave] ?? (clave === "modoPeriodo" ? "calendario" : clave === "intervalo" ? 1 : null);
    verificar(
      valorActivo === valorGuardado,
      `El ajuste activo de ${etiqueta} no coincide con su configuración por frecuencia.`
    );
  }
}

/**
 * Valida un objeto de configuración de período (`calendario`, `anclado` o `rango`).
 * @param {Object} configuracion Configuración a validar.
 * @param {string} [etiqueta] Nombre contextual para mensajes de error.
 * @returns {Object} La misma configuración validada.
 * @throws {Error} Error HTTP `400` si el modo, intervalo o fechas son incompatibles.
 */
export function validarConfiguracionPeriodo(configuracion, etiqueta = "período") {
  verificar(
    configuracion && typeof configuracion === "object" && !Array.isArray(configuracion),
    `Configuración de ${etiqueta} inválida.`
  );
  verificarSoloKeys(configuracion, CLAVES_PERIODO, etiqueta);
  if (configuracion.opcion !== undefined) {
    verificar(OPCIONES_PERIODO.has(configuracion.opcion), `Opción de ${etiqueta} inválida.`);
  }
  if (configuracion.modoPeriodo !== undefined) {
    verificar(MODOS_PERIODO.has(configuracion.modoPeriodo), `Modo de ${etiqueta} inválido.`);
  }
  if (configuracion.intervalo !== undefined) {
    verificar(
      Number.isInteger(configuracion.intervalo) && configuracion.intervalo >= 1 && configuracion.intervalo <= 32767,
      `El intervalo de ${etiqueta} debe ser un entero entre 1 y 32767.`
    );
  }
  if (configuracion.fechaAncla !== undefined && configuracion.fechaAncla !== null) {
    verificar(esValidoISOFecha(configuracion.fechaAncla), `La fecha ancla de ${etiqueta} no es válida.`);
  }
  for (const clave of ["customStart", "customEnd"]) {
    if (configuracion[clave] !== undefined && configuracion[clave] !== null) {
      verificar(esValidoISOFecha(configuracion[clave]), `La fecha ${clave} de ${etiqueta} no es válida.`);
    }
  }
  const modo = configuracion.modoPeriodo || "calendario";
  if (modo === "calendario") {
    verificar(
      (configuracion.fechaAncla === undefined || configuracion.fechaAncla === null) &&
        (configuracion.customStart === undefined || configuracion.customStart === null) &&
        (configuracion.customEnd === undefined || configuracion.customEnd === null),
      `La configuración de calendario de ${etiqueta} no admite fechas personalizadas.`
    );
  }
  if (modo === "anclado") {
    verificar(esValidoISOFecha(configuracion.fechaAncla), `El período anclado de ${etiqueta} requiere una fecha ancla válida.`);
    verificar(
      (configuracion.customStart === undefined || configuracion.customStart === null) &&
        (configuracion.customEnd === undefined || configuracion.customEnd === null),
      `El período anclado de ${etiqueta} no admite un rango exacto.`
    );
    verificar(
      Number.isInteger(configuracion.intervalo) && configuracion.intervalo >= 1 && configuracion.intervalo <= 32767,
      `El período anclado de ${etiqueta} requiere un intervalo entre 1 y 32767.`
    );
  }
  if (modo === "rango") {
    verificar(
      esValidoISOFecha(configuracion.customStart) &&
        esValidoISOFecha(configuracion.customEnd) &&
        configuracion.customStart <= configuracion.customEnd,
      `El rango personalizado de ${etiqueta} requiere fechas válidas y un inicio no posterior al fin.`
    );
  }
  return configuracion;
}

/**
 * Valida la estructura de alto nivel del estado (`meta`, `config`, listas obligatorias y períodos cerrados).
 * @param {Object} payload Estado JSON recibido.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si faltan listas o hay claves/períodos inválidos.
 */
export function validarPayloadStructure(payload) {
verificar(payload && typeof payload === "object" && !Array.isArray(payload), "El estado debe ser un objeto JSON.");
verificarSoloKeys(
  payload,
  new Set([
    "categoriasGastos", "meta", "config", "servicios", "pacientes", "citas",
    "seriesCitas", "cobros", "otrosGastos", "periodosFinancieros", "gastosRecurrentes",
    "apartados", "auditoria", "fuentesIngresos"
  ]),
  "estado"
);

const requeridoArrays = [
  "servicios",
  "pacientes",
  "citas",
  "cobros",
  "otrosGastos",
  "gastosRecurrentes",
  "categoriasGastos",
  "apartados",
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
  payload.fuentesIngresos === undefined ||
    (Array.isArray(payload.fuentesIngresos) &&
      payload.fuentesIngresos.every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento))),
  "Lista inválida en fuentesIngresos."
);
if (payload.meta !== undefined) {
  verificar(payload.meta && typeof payload.meta === "object" && !Array.isArray(payload.meta), "Metadatos inválidos.");
  verificarSoloKeys(payload.meta, new Set(["hoyISO", "demoDataVersion", "schemaVersion"]), "metadatos");
  for (const clave of ["demoDataVersion", "schemaVersion"]) {
    if (payload.meta[clave] !== undefined) {
      verificar(Number.isInteger(payload.meta[clave]) && payload.meta[clave] > 0, `Valor inválido en metadatos: ${clave}.`);
    }
    if (payload.meta.hoyISO !== undefined) {
      verificar(esValidoISOFecha(payload.meta.hoyISO), "La fecha actual de los metadatos no es válida.");
    }
  }
}
if (payload.config !== undefined) {
  verificar(payload.config && typeof payload.config === "object" && !Array.isArray(payload.config), "Configuración inválida.");
  verificarSoloKeys(
    payload.config,
    new Set([
      "tipoEmpresa", "recordatorios", "selectorGlobal", "periodicidades",
      "periodCustomizationLock", "periodCustomizationPrevious"
    ]),
    "configuración"
  );
  if (payload.config.periodCustomizationLock !== undefined && payload.config.periodCustomizationLock !== null) {
    verificarTexto(payload.config.periodCustomizationLock, "El bloqueo de personalización del período", { requerido: true });
  }
  if (payload.config.periodCustomizationPrevious !== undefined && payload.config.periodCustomizationPrevious !== null) {
    const anterior = payload.config.periodCustomizationPrevious;
    verificar(
      anterior && typeof anterior === "object" && !Array.isArray(anterior),
      "La configuración anterior del período no es válida."
    );
    verificarSoloKeys(
      anterior,
      new Set(["opcion", "fechaReferencia", "ajustesPorPeriodo", ...CLAVES_PERIODO]),
      "configuración anterior del selector"
    );
    validarConfiguracionPeriodo(
      Object.fromEntries([...CLAVES_PERIODO].filter((clave) => anterior[clave] !== undefined).map((clave) => [
        clave,
        anterior[clave]
      ])),
      "selector anterior"
    );
    if (anterior.opcion !== undefined) {
      verificar(OPCIONES_PERIODO.has(anterior.opcion), "Opción del selector anterior inválida.");
    }
    if (anterior.fechaReferencia !== undefined) {
      verificar(esValidoISOFecha(anterior.fechaReferencia), "Fecha de referencia anterior inválida.");
    }
    if (anterior.ajustesPorPeriodo !== undefined) {
      validarAjustesPorPeriodo(anterior.ajustesPorPeriodo, "selector anterior");
      validarPeriodoActivo(anterior, "selector anterior");
    }
  }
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
      new Set(["opcion", "fechaReferencia", "ajustesPorPeriodo", ...CLAVES_PERIODO]),
      "selector global"
    );
    validarConfiguracionPeriodo(
      Object.fromEntries([...CLAVES_PERIODO].filter((clave) => payload.config.selectorGlobal[clave] !== undefined).map((clave) => [
        clave,
        payload.config.selectorGlobal[clave]
      ])),
      "selector global"
    );
    if (payload.config.selectorGlobal.opcion !== undefined) {
      verificar(OPCIONES_PERIODO.has(payload.config.selectorGlobal.opcion), "Opción de período global inválida.");
    }
    if (payload.config.selectorGlobal.fechaReferencia !== undefined) {
      verificar(esValidoISOFecha(payload.config.selectorGlobal.fechaReferencia), "Fecha de referencia global inválida.");
    }
    if (payload.config.selectorGlobal.ajustesPorPeriodo !== undefined) {
      validarAjustesPorPeriodo(payload.config.selectorGlobal.ajustesPorPeriodo, "selector global");
      validarPeriodoActivo(payload.config.selectorGlobal, "selector global");
    }
  }
  if (payload.config.periodicidades !== undefined) {
    verificar(
      payload.config.periodicidades &&
        typeof payload.config.periodicidades === "object" &&
        !Array.isArray(payload.config.periodicidades),
      "Periodicidades inválidas."
    );
    const modules = new Set(["ingresos", "gastos", "apartados", "resumen"]);
    for (const [modulo, ajustes] of Object.entries(payload.config.periodicidades)) {
      verificar(modules.has(modulo), `Módulo de periodicidad no soportado: ${modulo}.`);
      verificar(ajustes && typeof ajustes === "object" && !Array.isArray(ajustes), `Periodicidad inválida: ${modulo}.`);
      verificarSoloKeys(
        ajustes,
        new Set(["nombre", "opcion", "estado", "ajustesPorPeriodo", ...CLAVES_PERIODO]),
        `periodicidad ${modulo}`
      );
      validarConfiguracionPeriodo(
        Object.fromEntries([...CLAVES_PERIODO].filter((clave) => ajustes[clave] !== undefined).map((clave) => [
          clave,
          ajustes[clave]
        ])),
        `periodicidad ${modulo}`
      );
      if (ajustes.nombre !== undefined) verificarTexto(ajustes.nombre, `Nombre de periodicidad ${modulo}`, { requerido: true });
      if (ajustes.opcion !== undefined) {
        verificar(["1d", "7d", "15d", "1m", "3m", "6m", "1y"].includes(ajustes.opcion), `Opción de periodicidad inválida: ${modulo}.`);
      }
      if (ajustes.estado !== undefined) {
        verificar(["activa", "suspendida", "finalizada"].includes(ajustes.estado), `Estado de periodicidad inválido: ${modulo}.`);
      }
      if (ajustes.esLegalMixta !== undefined) verificarBooleano(ajustes.esLegalMixta, `Indicador legal de periodicidad ${modulo}`);
      if (ajustes.ajustesPorPeriodo !== undefined) {
        validarAjustesPorPeriodo(ajustes.ajustesPorPeriodo, `periodicidad ${modulo}`);
        validarPeriodoActivo(ajustes, `periodicidad ${modulo}`);
      }
    }
  }
  if (payload.config.tipoEmpresa !== undefined) {
    verificar(
      ["PN", "PJ"].includes(payload.config.tipoEmpresa),
      "Tipo de empresa inválido."
    );
  }
}
verificar(
  payload.seriesCitas === undefined ||
    (Array.isArray(payload.seriesCitas) &&
      payload.seriesCitas.every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento))),
  "Lista inválida en seriesCitas."
);
const periodosFinancieros = payload.periodosFinancieros ?? [];
verificar(
  Array.isArray(periodosFinancieros) &&
    periodosFinancieros.every((periodo) => periodo && typeof periodo === "object" && !Array.isArray(periodo)),
  "Lista inválida en periodosFinancieros."
);
const periodosPorId = new Map();
for (const periodo of periodosFinancieros) {
  verificarSoloKeys(
    periodo,
    new Set(["id", "opcion", "etiqueta", "inicio", "fin", "estado", "cerradoEn"]),
    "períodos financieros"
  );
  verificar(esValidoISOFecha(periodo.inicio), `Fecha inicial inválida en período ${periodo.id || ""}.`);
  verificar(esValidoISOFecha(periodo.fin), `Fecha final inválida en período ${periodo.id || ""}.`);
  verificar(periodo.inicio <= periodo.fin, `El rango del período ${periodo.id || ""} es inválido.`);
  verificar(OPCIONES_PERIODO.has(periodo.opcion), `Opción inválida en período ${periodo.id || ""}.`);
  verificarTexto(periodo.etiqueta, `Etiqueta del período ${periodo.id || ""}`, { requerido: true });
  verificar(
    ["abierto", "cerrado"].includes(periodo.estado),
    `Estado inválido en período ${periodo.id || ""}.`
  );
  verificar(
    (periodo.estado === "abierto" && (periodo.cerradoEn === null || periodo.cerradoEn === undefined)) ||
      (periodo.estado === "cerrado" &&
        typeof periodo.cerradoEn === "string" &&
        Number.isFinite(Date.parse(periodo.cerradoEn))),
    `La fecha de cierre de ${periodo.id || "período"} no coincide con su estado.`
  );
  verificar(
    periodo.id === `period_${periodo.inicio}_${periodo.fin}`,
    `El identificador del período ${periodo.id || ""} no coincide con su rango.`
  );
  periodosPorId.set(periodo.id, periodo);
}
for (const [clave, items] of Object.entries({
  servicios: payload.servicios,
  pacientes: payload.pacientes,
  citas: payload.citas,
  seriesCitas: payload.seriesCitas || [],
  cobros: payload.cobros,
  fuentesIngresos: payload.fuentesIngresos || [],
  categoriasGastos: payload.categoriasGastos,
  otrosGastos: payload.otrosGastos,
  periodosFinancieros,
  gastosRecurrentes: payload.gastosRecurrentes,
  apartados: payload.apartados,
  auditoria: payload.auditoria
})) {
  verificarUnicoIds(items, clave);
}
for (const movimiento of [...payload.cobros, ...payload.otrosGastos]) {
  if (movimiento.periodoId === undefined || movimiento.periodoId === null) continue;
  verificarTexto(movimiento.periodoId, `El período del movimiento ${movimiento.id || ""}`, { requerido: true });
  verificar(
    periodosPorId.has(movimiento.periodoId),
    `El movimiento ${movimiento.id || ""} referencia un período inexistente.`
  );
}
for (const cobro of payload.cobros) {
  if (!["manual", "cita"].includes(cobro.origen)) continue;
  if (cobro.periodoId === undefined || cobro.periodoId === null) continue;
  const periodo = periodosPorId.get(cobro.periodoId);
  verificar(
    cobro.fecha >= periodo.inicio && cobro.fecha <= periodo.fin,
    `La fecha del cobro ${cobro.id || ""} no pertenece al período asignado.`
  );
}
for (const apartado of payload.apartados) {
  for (const entrega of apartado.entregas || []) {
    if (entrega.periodoId === undefined || entrega.periodoId === null) continue;
    const periodo = periodosPorId.get(entrega.periodoId);
    verificar(
      periodo?.estado === "cerrado",
      `El aporte ${entrega.id} debe referenciar un período cerrado existente.`
    );
    verificar(
      entrega.fecha >= periodo.inicio && entrega.fecha <= periodo.fin,
      `La fecha del aporte ${entrega.id} no pertenece al período asignado.`
    );
  }
}

}
