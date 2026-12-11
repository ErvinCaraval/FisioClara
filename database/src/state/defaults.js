const TIMEZONE = "America/Bogota";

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
    meta: { hoyISO: hoyISO, demoDataVersion: 6, schemaVersion: 6 },
    config: {
      tipoEmpresa: "PN",
      recordatorios: [],
      selectorGlobal: { opcion: "1m", fechaReferencia: hoyISO },
      periodicidades: {
        ingresos: { nombre: "Ingresos", opcion: "1m", estado: "activa" },
        gastos: { nombre: "Gastos", opcion: "1m", estado: "activa" },
        apartados: { nombre: "Apartados y diezmo", opcion: "1m", estado: "activa" },
        resumen: { nombre: "Resumen financiero", opcion: "1m", estado: "activa" },
        obligaciones: { nombre: "Obligaciones legales", opcion: "1m", estado: "activa", esLegalMixta: true }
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
    obligaciones: [],
    auditoria: []
  };
}
