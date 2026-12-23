const TIMEZONE = "America/Bogota";
export const ESTADO_ESQUEMA_VERSION = 14;

/**
 * Obtiene la fecha calendario actual en zona horaria America/Bogota.
 * @param {Date} [ahora] Fecha de referencia opcional.
 * @returns {string} Fecha ISO en formato `YYYY-MM-DD`.
 */
export function obtenerHoyISO(ahora = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(ahora);
  const values = Object.fromEntries(parts.map((parte) => [parte.type, parte.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Construye un estado inicial limpio para un nuevo usuario o reinicio de datos.
 * @param {string} [hoyISO] Fecha ISO actual usada como referencia por defecto.
 * @returns {Object} Estado inicial con catálogos vacíos, servicio base y regla de diezmo.
 */
export function construirLimpioEstado(hoyISO = obtenerHoyISO()) {
  return {
    categoriasGastos: [],
    meta: { hoyISO: hoyISO, demoDataVersion: 6, schemaVersion: ESTADO_ESQUEMA_VERSION },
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
    gastosRecurrentes: [],
    apartados: [{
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
    }],
    auditoria: []
  };
}
