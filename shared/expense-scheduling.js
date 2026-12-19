const FRECUENCIA_ORDEN = new Map([
  ["Diario", 0],
  ["Semanal", 1],
  ["Quincenal", 2],
  ["Mensual", 3],
  ["Trimestral", 4],
  ["Semestral", 5],
  ["Anual", 6]
]);

const PERIODO_ORDEN = new Map([
  ["1d", 0],
  ["7d", 1],
  ["15d", 2],
  ["1m", 3],
  ["3m", 4],
  ["6m", 5],
  ["1y", 6]
]);

function esFechaISO(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 1) return false;
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  fecha.setUTCFullYear(ano);
  return fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

function agregarDias(fechaISO, dias) {
  const [ano, mes, dia] = fechaISO.split("-").map(Number);
  const fecha = new Date(0);
  fecha.setUTCHours(0, 0, 0, 0);
  fecha.setUTCFullYear(ano, mes - 1, dia + dias);
  return `${String(fecha.getUTCFullYear()).padStart(4, "0")}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}-${String(fecha.getUTCDate()).padStart(2, "0")}`;
}

function fechaEnMes(ano, mes, dia) {
  const totalMeses = ano * 12 + mes - 1;
  const destinoAno = Math.floor(totalMeses / 12);
  const destinoMes = ((totalMeses % 12) + 12) % 12 + 1;
  const finMes = new Date(0);
  finMes.setUTCHours(0, 0, 0, 0);
  finMes.setUTCFullYear(destinoAno, destinoMes, 0);
  return `${String(destinoAno).padStart(4, "0")}-${String(destinoMes).padStart(2, "0")}-${String(Math.min(dia, finMes.getUTCDate())).padStart(2, "0")}`;
}

function agregarMesesAnclados(anclaISO, cantidadMeses) {
  const [ano, mes, dia] = anclaISO.split("-").map(Number);
  return fechaEnMes(ano, mes + cantidadMeses, dia);
}

function siguienteFecha(frecuencia, fechaISO, anclaISO, intervalo) {
  if (frecuencia === "Diario") return agregarDias(fechaISO, intervalo);
  if (frecuencia === "Semanal") return agregarDias(fechaISO, intervalo * 7);
  if (frecuencia === "Quincenal") {
    let siguiente = fechaISO;
    for (let ciclo = 0; ciclo < intervalo; ciclo += 1) {
      const [ano, mes, dia] = siguiente.split("-").map(Number);
      siguiente = dia < 16
        ? `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-16`
        : fechaEnMes(ano, mes + 1, 1);
    }
    return siguiente;
  }

  const meses = { Mensual: 1, Trimestral: 3, Semestral: 6, Anual: 12 }[frecuencia];
  if (!meses) return null;
  const [anclaAno, anclaMes] = anclaISO.split("-").map(Number);
  const [ano, mes] = fechaISO.split("-").map(Number);
  const mesesTranscurridos = (ano - anclaAno) * 12 + mes - anclaMes;
  const incremento = meses * intervalo;
  let ciclo = Math.max(0, Math.floor(mesesTranscurridos / incremento) + 1);
  let siguiente = agregarMesesAnclados(anclaISO, ciclo * incremento);
  while (siguiente <= fechaISO) {
    ciclo += 1;
    siguiente = agregarMesesAnclados(anclaISO, ciclo * incremento);
  }
  return siguiente;
}

export function frecuenciaGastoPermitida(frecuencia, opcionPeriodo) {
  const ordenFrecuencia = FRECUENCIA_ORDEN.get(frecuencia);
  const ordenPeriodo = PERIODO_ORDEN.get(opcionPeriodo);
  return ordenFrecuencia !== undefined && ordenPeriodo !== undefined && ordenFrecuencia <= ordenPeriodo;
}

export function generarFechasGastoEnRango({
  inicio,
  fin,
  frecuencia,
  intervalo = 1,
  maxOcurrencias = 366
}) {
  if (
    !esFechaISO(inicio) ||
    !esFechaISO(fin) ||
    inicio > fin ||
    !FRECUENCIA_ORDEN.has(frecuencia) ||
    !Number.isInteger(intervalo) ||
    intervalo < 1 ||
    intervalo > 365 ||
    !Number.isInteger(maxOcurrencias) ||
    maxOcurrencias < 1
  ) {
    return null;
  }

  const fechas = [];
  let fecha = inicio;
  while (fecha <= fin) {
    fechas.push(fecha);
    if (fechas.length > maxOcurrencias) return null;
    fecha = siguienteFecha(frecuencia, fecha, inicio, intervalo);
    if (!fecha) return null;
  }
  return fechas;
}
