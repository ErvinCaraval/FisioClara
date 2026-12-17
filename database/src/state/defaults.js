const TIMEZONE = "America/Bogota";
export const ESTADO_ESQUEMA_VERSION = 12;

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

export function construirLimpioEstado(hoyISO = obtenerHoyISO()) {
  return {
    categoriasGastos: [],
    meta: { hoyISO: hoyISO, demoDataVersion: 6, schemaVersion: ESTADO_ESQUEMA_VERSION },
    config: {
      tipoEmpresa: "PN",
      recordatorios: [],
      periodCustomizationLock: null,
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
