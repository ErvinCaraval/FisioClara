import {
  DEMO_DATOS_VERSION,
  GASTO_FREQUENCIES,
  GASTO_TYPES,
  ESTADO_ESQUEMA_VERSION,
  PERIODO_OPCIONES
} from "../config/constants.js";
import { obtenerHoyISO } from "./periods.js";
import { esValidoISOFecha } from "../domain/dates.js";

/**
 * Construye una estructura de estado inicial limpia y lista para un usuario o respaldo vacío.
 * @param {string} [hoyISO] Fecha de referencia ISO (`YYYY-MM-DD`).
 * @returns {object} Estado inicial completo de la aplicación.
 */
export function construirLimpioEstado(hoyISO = obtenerHoyISO()) {
  return {
    categoriasGastos: [],
    gastosRecurrentes: [],
    meta: {
      hoyISO: hoyISO,
      demoDataVersion: DEMO_DATOS_VERSION,
      schemaVersion: ESTADO_ESQUEMA_VERSION
    },
    config: {
      tipoEmpresa: "PN",
      recordatorios: [],
      periodCustomizationLock: null,
      periodCustomizationPrevious: null,
      selectorGlobal: {
        opcion: "1m",
        fechaReferencia: hoyISO,
        modoPeriodo: "calendario",
        intervalo: 1,
        fechaAncla: null,
        customStart: null,
        customEnd: null,
        ajustesPorPeriodo: {}
      },
      periodicidades: {
        ingresos: { nombre: "Ingresos", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} },
        gastos: { nombre: "Gastos", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} },
        apartados: { nombre: "Apartados y diezmo", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} },
        resumen: { nombre: "Resumen financiero", opcion: "1m", estado: "activa", modoPeriodo: "calendario", intervalo: 1, fechaAncla: null, customStart: null, customEnd: null, ajustesPorPeriodo: {} }
      }
    },
    servicios: [
      {
        id: "srv_dom",
        nombre: "Fisioterapia a domicilio",
        duracionMin: 60,
        valor: 80000,
        recargoDomicilio: 0,
        lugar: "Domicilio"
      }
    ],
    pacientes: [],
    citas: [],
    seriesCitas: [],
    fuentesIngresos: [],
    cobros: [],
    otrosGastos: [],
    periodosFinancieros: [],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        base: "c",
        destino: "Diezmo",
        frecuencia: "Mensual",
        fechaInicio: hoyISO,
        primeraAplicacion: hoyISO,
        fechaFin: null,
        estado: "activa",
        configuraciones: [],
        deducciones: [],
        entregas: []
      }
    ],
    auditoria: []
  };
}

function individualizarCobros(cobros) {
  const identificadores = new Set(cobros.map((cobro) => cobro.id).filter(Boolean));
  const filasPorCobro = new Map();
  const citaIdsPorCobro = new Map();

  function nuevoIdentificador(base, indice) {
    let identificador = `${base}_individual_${indice + 1}`;
    let sufijo = 1;
    while (identificadores.has(identificador)) identificador = `${base}_individual_${indice + 1}_${++sufijo}`;
    identificadores.add(identificador);
    return identificador;
  }

  function copiarSinAsignaciones(pago) {
    const copia = { ...pago };
    delete copia.asignaciones;
    return copia;
  }

  for (const cobro of cobros.filter((elemento) => !elemento.esDevolucion)) {
    const asignaciones = Array.isArray(cobro.asignaciones) ? cobro.asignaciones : [];
    const movimientos = asignaciones.length
      ? asignaciones.map((asignacion) => ({ citaId: asignacion.citaId, monto: asignacion.monto }))
      : [{ citaId: cobro.citaId || null, monto: cobro.monto }];
    const filas = movimientos.map((movimiento, indice) => {
      return {
        ...copiarSinAsignaciones(cobro),
        id: indice === 0 ? cobro.id : nuevoIdentificador(cobro.id, indice),
        citaId: movimiento.citaId || null,
        monto: movimiento.monto
      };
    });
    filasPorCobro.set(cobro.id, filas);
    citaIdsPorCobro.set(cobro.id, new Map(filas.map((fila) => [fila.citaId, fila.id])));
  }

  for (const devolucion of cobros.filter((elemento) => elemento.esDevolucion)) {
    const origenId = devolucion.cobroOrigenId ||
      (typeof devolucion.nota === "string" && devolucion.nota.startsWith("Devolución de ")
        ? devolucion.nota.slice("Devolución de ".length)
        : null);
    const origen = filasPorCobro.get(origenId) || [];
    const citasDevolucion = citaIdsPorCobro.get(origenId);
    const asignaciones = Array.isArray(devolucion.asignaciones) ? devolucion.asignaciones : [];
    const movimientos = asignaciones.length
      ? asignaciones.map((asignacion) => ({ citaId: asignacion.citaId, monto: asignacion.monto }))
      : [{ citaId: devolucion.citaId || null, monto: devolucion.monto }];
    if (origen.length > 1 && movimientos.some((movimiento) => !movimiento.citaId)) {
      throw new TypeError(`No se puede individualizar la devolución ${devolucion.id}: falta identificar la cita.`);
    }

    const filas = movimientos.map((movimiento, indice) => {
      const origenIndividual = origen.length > 1
        ? citasDevolucion?.get(movimiento.citaId)
        : origen[0]?.id || origenId;
      if (origen.length > 1 && !origenIndividual) {
        throw new TypeError(`No se puede individualizar la devolución ${devolucion.id}: la cita no corresponde al cobro.`);
      }
      return {
        ...copiarSinAsignaciones(devolucion),
        id: indice === 0 ? devolucion.id : nuevoIdentificador(devolucion.id, indice),
        citaId: movimiento.citaId || null,
        monto: movimiento.monto,
        ...(origenIndividual ? { cobroOrigenId: origenIndividual } : {})
      };
    });
    filasPorCobro.set(devolucion.id, filas);
  }

  return cobros.flatMap((cobro) => filasPorCobro.get(cobro.id) || [cobro]);
}

/**
 * Normaliza y migra un objeto de estado guardado al esquema vigente del frontend.
 * @param {object} guardado Estado crudo recuperado o importado.
 * @param {string} [hoyISO] Fecha de referencia actual (`YYYY-MM-DD`).
 * @returns {{state: object, categoriesChanged: boolean}} Estado normalizado e indicador de ajuste en categorías.
 */
export function normalizarEstado(guardado, hoyISO = obtenerHoyISO()) {
  const defaults = construirLimpioEstado(hoyISO);
  const normalized = {
    ...defaults,
    ...guardado,
    meta: {
      ...defaults.meta,
      ...(guardado.meta || {}),
      hoyISO: hoyISO,
      schemaVersion: ESTADO_ESQUEMA_VERSION
    },
    config: {
      ...defaults.config,
      ...(guardado.config || {}),
      recordatorios: Array.isArray(guardado.config?.recordatorios) ? guardado.config.recordatorios : [],
      periodCustomizationLock:
        typeof guardado.config?.periodCustomizationLock === "string"
          ? guardado.config.periodCustomizationLock
          : null,
      periodCustomizationPrevious:
        guardado.config?.periodCustomizationPrevious &&
        typeof guardado.config.periodCustomizationPrevious === "object" &&
        !Array.isArray(guardado.config.periodCustomizationPrevious)
          ? structuredClone(guardado.config.periodCustomizationPrevious)
          : null,
      selectorGlobal: {
        ...defaults.config.selectorGlobal,
        ...(guardado.config?.selectorGlobal || {})
      },
      periodicidades: {
        ...defaults.config.periodicidades,
        ...(guardado.config?.periodicidades || {})
      }
    }
  };
  delete normalized.gastos;
  delete normalized.metasAhorro;
  delete normalized.obligaciones;
  delete normalized.config.periodicidades.obligaciones;
  if (normalized.config.periodicidades.gastos?.nombre === "Viajes") {
    normalized.config.periodicidades.gastos.nombre = "Gastos";
  }

  [
    "servicios",
    "pacientes",
    "citas",
    "seriesCitas",
    "fuentesIngresos",
    "cobros",
    "otrosGastos",
    "periodosFinancieros",
    "gastosRecurrentes",
    "auditoria"
  ].forEach((clave) => {
    if (!Array.isArray(normalized[clave])) normalized[clave] = defaults[clave];
  });
  normalized.periodosFinancieros = normalized.periodosFinancieros.filter(
    (periodo) => periodo && typeof periodo === "object" && !Array.isArray(periodo)
  );

  const guardadoCategorias = Array.isArray(guardado.categoriasGastos)
    ? guardado.categoriasGastos
    : defaults.categoriasGastos;
  normalized.categoriasGastos = guardadoCategorias.filter(
    (categoria) =>
      typeof categoria.id !== "string" ||
      !categoria.id.startsWith("cat_") ||
      categoria.id.startsWith("cat_gas_")
  );
  normalized.apartados = Array.isArray(guardado.apartados) ? guardado.apartados : [];
  normalized.apartados.forEach((apartado) => {
    if (!Array.isArray(apartado.entregas)) apartado.entregas = [];
  });
  normalized.gastosRecurrentes.forEach((gasto) => {
    if (!Array.isArray(gasto.ocurrencias)) gasto.ocurrencias = [];
    if (!Number.isInteger(gasto.intervalo) || gasto.intervalo < 1) gasto.intervalo = 1;
    if (!["fijo", "variable"].includes(gasto.tipoImporte)) gasto.tipoImporte = "fijo";
    if (!["activa", "suspendida", "finalizada"].includes(gasto.estado)) gasto.estado = "activa";
    if (gasto.fechaFin === undefined) gasto.fechaFin = null;
    if (gasto.descripcion === undefined) gasto.descripcion = "";
  });
  const servicioIds = new Set(normalized.servicios.map((servicio) => servicio.id));
  normalized.pacientes.forEach((persona) => {
    if (!Array.isArray(persona.servicioIds) || (!persona.servicioIds.length && "tarifa" in persona)) {
      const anteriorRate = Number(persona.tarifa);
      const coincidenteServicio = normalized.servicios.find((servicio) => Number(servicio.valor) === anteriorRate);
      const alternativoServicio = coincidenteServicio || normalized.servicios[0];
      persona.servicioIds = alternativoServicio ? [alternativoServicio.id] : [];
    }
    persona.servicioIds = [...new Set(persona.servicioIds.filter((identificador) => servicioIds.has(identificador)))];
    delete persona.tarifa;
  });

  normalized.citas.forEach((cita) => {
    if (!Array.isArray(cita.servicioIds) || (!cita.servicioIds.length && cita.servicioId)) {
      cita.servicioIds = cita.servicioId ? [cita.servicioId] : [];
    }
    cita.servicioIds = [...new Set(cita.servicioIds.filter((identificador) => typeof identificador === "string" && identificador))];
    delete cita.servicioId;
  });
  normalized.cobros = individualizarCobros(normalized.cobros);

  const diezmoRegla = normalized.apartados.find(
    (apartado) => apartado.id === "apa_diezmo" || (apartado.nombre || "").trim().toLowerCase() === "diezmo"
  );
  if (!diezmoRegla) {
    normalized.apartados.unshift({ ...defaults.apartados[0], entregas: [] });
  } else {
    Object.assign(diezmoRegla, {
      id: "apa_diezmo",
      nombre: "Diezmo",
      tipo: diezmoRegla.tipo === "fijo" ? "fijo" : "porcentaje",
      valor: Number(diezmoRegla.valor) > 0 ? Number(diezmoRegla.valor) : 10,
      base: diezmoRegla.base === "a" ? "a" : "c",
      destino: diezmoRegla.destino || "Diezmo",
      frecuencia: GASTO_FREQUENCIES.includes(diezmoRegla.frecuencia) ? diezmoRegla.frecuencia : "Mensual",
      fechaInicio: diezmoRegla.fechaInicio || hoyISO,
      primeraAplicacion: diezmoRegla.primeraAplicacion || hoyISO,
      fechaFin: diezmoRegla.fechaFin || null,
      estado: ["activa", "suspendida", "finalizada"].includes(diezmoRegla.estado) ? diezmoRegla.estado : "activa"
    });
    if (!Array.isArray(diezmoRegla.entregas)) diezmoRegla.entregas = [];
    if (!Array.isArray(diezmoRegla.configuraciones)) diezmoRegla.configuraciones = [];
    if (!Array.isArray(diezmoRegla.deducciones)) diezmoRegla.deducciones = [];
  }

  const periodoConfigs = [
    normalized.config.selectorGlobal,
    ...Object.values(normalized.config.periodicidades)
  ];
  periodoConfigs.forEach((periodoConfiguracion) => {
    if (!periodoConfiguracion || typeof periodoConfiguracion !== "object") return;
    delete periodoConfiguracion.modalidad;
    delete periodoConfiguracion.fechaInicio;
    if (!["calendario", "anclado", "rango"].includes(periodoConfiguracion.modoPeriodo)) {
      periodoConfiguracion.modoPeriodo = "calendario";
    }
    if (
      !Number.isInteger(periodoConfiguracion.intervalo) ||
      periodoConfiguracion.intervalo < 1 ||
      periodoConfiguracion.intervalo > 32767
    ) {
      periodoConfiguracion.intervalo = 1;
    }
    if (periodoConfiguracion.modoPeriodo === "anclado" && !esValidoISOFecha(periodoConfiguracion.fechaAncla)) {
      periodoConfiguracion.modoPeriodo = "calendario";
    }
    if (
      periodoConfiguracion.modoPeriodo === "rango" &&
      (!esValidoISOFecha(periodoConfiguracion.customStart) ||
        !esValidoISOFecha(periodoConfiguracion.customEnd) ||
        periodoConfiguracion.customStart > periodoConfiguracion.customEnd)
    ) {
      periodoConfiguracion.modoPeriodo = "calendario";
    }
    if (periodoConfiguracion.modoPeriodo === "rango") {
      if (!esValidoISOFecha(periodoConfiguracion.fechaAncla)) periodoConfiguracion.fechaAncla = null;
    } else if (periodoConfiguracion.modoPeriodo !== "anclado") {
      periodoConfiguracion.fechaAncla = null;
    }
    if (periodoConfiguracion.modoPeriodo !== "rango") {
      periodoConfiguracion.customStart = null;
      periodoConfiguracion.customEnd = null;
    }
    const ajustesGuardados =
      periodoConfiguracion.ajustesPorPeriodo &&
      typeof periodoConfiguracion.ajustesPorPeriodo === "object" &&
      !Array.isArray(periodoConfiguracion.ajustesPorPeriodo)
        ? periodoConfiguracion.ajustesPorPeriodo
        : {};
    const ajustesNormalizados = {};
    for (const [opcion, ajuste] of Object.entries(ajustesGuardados)) {
      if (!PERIODO_OPCIONES.some((elemento) => elemento.id === opcion)) continue;
      if (!ajuste || typeof ajuste !== "object" || Array.isArray(ajuste)) continue;
      const modo = ["calendario", "anclado", "rango"].includes(ajuste.modoPeriodo)
        ? ajuste.modoPeriodo
        : "calendario";
      const intervalo =
        Number.isInteger(ajuste.intervalo) && ajuste.intervalo >= 1 && ajuste.intervalo <= 32767
          ? ajuste.intervalo
          : 1;
      const anclaValida = esValidoISOFecha(ajuste.fechaAncla);
      const rangoValido =
        esValidoISOFecha(ajuste.customStart) &&
        esValidoISOFecha(ajuste.customEnd) &&
        ajuste.customStart <= ajuste.customEnd;
      const modoValido =
        (modo === "anclado" && !anclaValida) || (modo === "rango" && !rangoValido)
          ? "calendario"
          : modo;
      ajustesNormalizados[opcion] = {
        modoPeriodo: modoValido,
        intervalo,
        fechaAncla:
          modoValido === "anclado" || (modoValido === "rango" && anclaValida)
            ? ajuste.fechaAncla
            : null,
        customStart: modoValido === "rango" ? ajuste.customStart : null,
        customEnd: modoValido === "rango" ? ajuste.customEnd : null
      };
    }
    if (
      periodoConfiguracion.modoPeriodo !== "calendario" &&
      PERIODO_OPCIONES.some((elemento) => elemento.id === periodoConfiguracion.opcion) &&
      !ajustesNormalizados[periodoConfiguracion.opcion]
    ) {
      const { modoPeriodo, intervalo, fechaAncla, customStart, customEnd } = periodoConfiguracion;
      ajustesNormalizados[periodoConfiguracion.opcion] = {
        modoPeriodo,
        intervalo,
        fechaAncla,
        customStart,
        customEnd
      };
    }
    periodoConfiguracion.ajustesPorPeriodo = ajustesNormalizados;
  });

  let categoriasCambiado = normalized.categoriasGastos.length !== guardadoCategorias.length;
  normalized.categoriasGastos.forEach((categoria) => {
    if (!GASTO_FREQUENCIES.includes(categoria.frecuencia)) {
      categoria.frecuencia = "Ocasional";
      categoriasCambiado = true;
    }
    if (!GASTO_TYPES.includes(categoria.tipo)) {
      categoria.tipo = "Sin clasificar";
      categoriasCambiado = true;
    }
  });

  const frecuenciaPorCategoria = new Map(
    normalized.categoriasGastos.map((categoria) => [categoria.nombre, categoria.frecuencia])
  );
  normalized.otrosGastos.forEach((gasto) => {
    delete gasto.obligacionId;
    const categoriaFrecuencia = frecuenciaPorCategoria.get(gasto.categoria);
    const frecuencia = GASTO_FREQUENCIES.includes(gasto.frecuencia)
      ? gasto.frecuencia
      : GASTO_FREQUENCIES.includes(categoriaFrecuencia)
        ? categoriaFrecuencia
        : "Ocasional";
    if (gasto.frecuencia !== frecuencia) {
      gasto.frecuencia = frecuencia;
      categoriasCambiado = true;
    }
    gasto.fechaOcurrencia = gasto.fechaOcurrencia || gasto.fecha;
    gasto.estadoPago = gasto.estadoPago === "pendiente" ? "pendiente" : "pagado";
    if (gasto.estadoPago === "pagado") {
      gasto.fechaPago = gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
    } else {
      gasto.fechaPago = null;
    }
  });

  return { state: normalized, categoriesChanged: categoriasCambiado };
}

/**
 * Comprueba si el estado carece de movimientos, citas, pacientes o registros significativos.
 * @param {object} estado Estado normalizado a inspeccionar.
 * @returns {boolean} `true` si el estado se considera vacío.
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
    (estado.auditoria?.length || 0) === 0 &&
    (estado.servicios?.length || 0) <= 1 &&
    (estado.apartados?.length || 0) <= 1
  );
}

/**
 * Valida la estructura mínima de un respaldo JSON antes de normalizarlo e importarlo.
 * @param {unknown} guardado Contenido parseado del respaldo.
 * @param {string} [hoyISO] Fecha de referencia para completar metadatos faltantes.
 * @returns {object} Estado normalizado listo para restaurar.
 * @throws {TypeError} Si el respaldo no cumple el esquema esperado.
 */
export function validarRespaldo(guardado, hoyISO = obtenerHoyISO()) {
  if (!guardado || typeof guardado !== "object" || Array.isArray(guardado)) {
    throw new TypeError("El respaldo debe contener un objeto JSON válido.");
  }

  const requeridoArrays = [
    "servicios",
    "pacientes",
    "citas",
    "cobros",
    "otrosGastos",
    "categoriasGastos",
    "apartados",
    "auditoria"
  ];
  for (const clave of requeridoArrays) {
    if (
      !Array.isArray(guardado[clave]) ||
      guardado[clave].some((elemento) => !elemento || typeof elemento !== "object" || Array.isArray(elemento))
    ) {
      throw new TypeError(`El respaldo no contiene una lista válida de ${clave}.`);
    }
  }
  return normalizarEstado(guardado, hoyISO).state;
}
