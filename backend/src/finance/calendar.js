export const PERIODO_FRECUENCIA_POR_OPCION = {
  "1d": "Diario",
  "7d": "Semanal",
  "15d": "Quincenal",
  "1m": "Mensual",
  "3m": "Trimestral",
  "6m": "Semestral",
  "1y": "Anual"
};

export function enRango(fechaISO, inicioISO, finISO) {
  return fechaISO >= inicioISO && fechaISO <= finISO;
}

export function agregarDiasISO(iso, delta) {
  const [year, month, day] = iso.split("-").map(Number);
  const fecha = new Date(0);
  fecha.setUTCHours(0, 0, 0, 0);
  fecha.setUTCFullYear(year, month - 1, day + delta);
  return `${String(fecha.getUTCFullYear()).padStart(4, "0")}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}-${String(fecha.getUTCDate()).padStart(2, "0")}`;
}

export function agregarMesesClamped(iso, meses) {
  const [year, month, day] = iso.split("-").map(Number);
  return fechaEnMes(year, month + meses, day);
}

export function fechaEnMes(ano, mes, dia) {
  const totalMeses = ano * 12 + mes - 1;
  const destinoAno = Math.floor(totalMeses / 12);
  const destinoMes = ((totalMeses % 12) + 12) % 12 + 1;
  const fechaFinMes = new Date(0);
  fechaFinMes.setUTCHours(0, 0, 0, 0);
  fechaFinMes.setUTCFullYear(destinoAno, destinoMes, 0);
  const maxDia = fechaFinMes.getUTCDate();
  return `${String(destinoAno).padStart(4, "0")}-${String(destinoMes).padStart(2, "0")}-${String(Math.min(dia, maxDia)).padStart(2, "0")}`;
}

export function primeroRecurrenteOcurrencia(frecuencia, inicioISO, vencimientoDia, modoIntervalo = "calendario") {
  if (modoIntervalo === "anclado") return inicioISO;
  if (frecuencia === "Quincenal") {
    const [ano, mes, dia] = inicioISO.split("-").map(Number);
    if (dia <= 1) return `${ano}-${String(mes).padStart(2, "0")}-01`;
    if (dia <= 16) return `${ano}-${String(mes).padStart(2, "0")}-16`;
    const siguienteMes = agregarMesesClamped(inicioISO, 1);
    return `${siguienteMes.slice(0, 7)}-01`;
  }

  const intervalo = { Mensual: 1, Trimestral: 3, Semestral: 6, Anual: 12 }[frecuencia];
  if (!intervalo || !Number.isInteger(vencimientoDia) || vencimientoDia < 1 || vencimientoDia > 31) return inicioISO;

  const [ano, mes] = inicioISO.split("-").map(Number);
  const ocurrencia = fechaEnMes(ano, mes, vencimientoDia);
  return ocurrencia < inicioISO ? fechaEnMes(ano, mes + intervalo, vencimientoDia) : ocurrencia;
}

export function siguienteRecurrenteOcurrencia(
  frecuencia,
  fechaISO,
  anclaISO,
  vencimientoDia = null,
  modoIntervalo = "calendario",
  intervalo = 1
) {
  if (modoIntervalo === "anclado") {
    if (!Number.isInteger(intervalo) || intervalo < 1) return null;
    if (frecuencia === "Diario") return agregarDiasISO(fechaISO, intervalo);
    if (frecuencia === "Semanal") return agregarDiasISO(fechaISO, intervalo * 7);
    if (frecuencia === "Quincenal") return agregarDiasISO(fechaISO, intervalo * 15);

    const mesesBase = { Mensual: 1, Trimestral: 3, Semestral: 6, Anual: 12 }[frecuencia];
    if (!mesesBase) return null;
    const [anchorYear, anchorMonth, anchorDay] = anclaISO.split("-").map(Number);
    const [year, month] = fechaISO.split("-").map(Number);
    const monthsElapsed = (year - anchorYear) * 12 + month - anchorMonth;
    const monthsPerOccurrence = mesesBase * intervalo;
    let cycle = Math.max(0, Math.floor(monthsElapsed / monthsPerOccurrence) + 1);
    let next = fechaEnMes(anchorYear, anchorMonth + cycle * monthsPerOccurrence, anchorDay);
    while (next <= fechaISO) {
      cycle += 1;
      next = fechaEnMes(anchorYear, anchorMonth + cycle * monthsPerOccurrence, anchorDay);
    }
    return next;
  }

  if (frecuencia === "Diario") return agregarDiasISO(fechaISO, 1);
  if (frecuencia === "Semanal") return agregarDiasISO(fechaISO, 7);
  if (frecuencia === "Quincenal") {
    const [y, m, d] = fechaISO.split("-").map(Number);
    if (d <= 15) return `${y}-${String(m).padStart(2, "0")}-16`;
    const siguiente = agregarMesesClamped(fechaISO, 1);
    return siguiente.slice(0, 8) + "01";
  }
  const mesesPorFrecuencia = { Mensual: 1, Trimestral: 3, Semestral: 6, Anual: 12 };
  const mesesFrecuencia = mesesPorFrecuencia[frecuencia];
  if (mesesFrecuencia) {
    const [anclaAno, anclaMes] = anclaISO.split("-").map(Number);
    const [ano, mes] = fechaISO.split("-").map(Number);
    const transcurridoMeses = (ano - anclaAno) * 12 + mes - anclaMes;
    if (Number.isInteger(vencimientoDia) && vencimientoDia >= 1 && vencimientoDia <= 31) {
      return fechaEnMes(anclaAno, anclaMes + transcurridoMeses + mesesFrecuencia, vencimientoDia);
    }
    return agregarMesesClamped(anclaISO, transcurridoMeses + mesesFrecuencia);
  }
  return null;
}
