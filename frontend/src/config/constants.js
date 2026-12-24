export const ALMACENAMIENTO_CLAVE = "fisioclara_proto_v10";
export const TEMA_ALMACENAMIENTO_CLAVE = "fisioclara_theme";
export const DEMO_DATOS_VERSION = 6;
export const ESTADO_ESQUEMA_VERSION = 14;
export const TIMEZONE = "America/Bogota";

export const NAV_TABS = Object.freeze({
  hoy: "Resumen general",
  agenda: "Agenda",
  dinero: "Dinero",
  historial: "Historial"
});

export const AGENDA_TABS = Object.freeze(["citas", "personas", "servicios"]);
export const MONEY_TABS = Object.freeze(["ingresos", "gastos", "apartados", "resumen", "proyecciones"]);

export const MONEY_PESTANA_LABELS = Object.freeze({
  ingresos: "Ingresos",
  gastos: "Gastos",
  apartados: "Apartados",
  resumen: "Análisis",
  proyecciones: "Proyección"
});

export const PAGO_METHODS = Object.freeze([
  "Nequi",
  "Daviplata",
  "Cuenta bancaria",
  "Efectivo"
]);

export const GASTO_TYPES = Object.freeze(["Trabajo", "Personal", "Sin clasificar"]);

export const GASTO_FREQUENCIES = Object.freeze([
  "Diario",
  "Semanal",
  "Quincenal",
  "Mensual",
  "Trimestral",
  "Semestral",
  "Anual",
  "Ocasional"
]);

export const PERIODO_OPCIONES = Object.freeze([
  { id: "1d", label: "Diario", short: "Diario" },
  { id: "7d", label: "Semanal", short: "Semanal" },
  { id: "15d", label: "Quincenal", short: "Quincenal" },
  { id: "1m", label: "Mensual", short: "Mensual" },
  { id: "3m", label: "Trimestral", short: "Trimestral" },
  { id: "6m", label: "Semestral", short: "Semestral" },
  { id: "1y", label: "Anual", short: "Anual" }
]);

export const PERIODO_CONTEXTO_LABELS = Object.freeze({
  "1d": "hoy",
  "7d": "esta semana",
  "15d": "esta quincena",
  "1m": "este mes",
  "3m": "este trimestre",
  "6m": "este semestre",
  "1y": "este año"
});

export const PERIODO_FRECUENCIA_POR_OPCION = Object.freeze({
  "1d": "Diario",
  "7d": "Semanal",
  "15d": "Quincenal",
  "1m": "Mensual",
  "3m": "Trimestral",
  "6m": "Semestral",
  "1y": "Anual"
});

