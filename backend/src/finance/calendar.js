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
  const [y, m, d] = iso.split("-").map(Number);
  const fecha = new Date(Date.UTC(y, m - 1, d + delta));
  return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}-${String(fecha.getUTCDate()).padStart(2, "0")}`;
}

export function agregarMesesClamped(iso, meses) {
  const [y, m, d] = iso.split("-").map(Number);
  const total = y * 12 + (m - 1) + meses;
  const destinoY = Math.floor(total / 12);
  const destinoM = (total % 12) + 1;
  const maxDia = new Date(Date.UTC(destinoY, destinoM, 0)).getUTCDate();
  return `${destinoY}-${String(destinoM).padStart(2, "0")}-${String(Math.min(d, maxDia)).padStart(2, "0")}`;
}

export function fechaEnMes(ano, mes, dia) {
  const totalMeses = ano * 12 + mes - 1;
  const destinoAno = Math.floor(totalMeses / 12);
  const destinoMes = ((totalMeses % 12) + 12) % 12 + 1;
  const maxDia = new Date(Date.UTC(destinoAno, destinoMes, 0)).getUTCDate();
  return `${destinoAno}-${String(destinoMes).padStart(2, "0")}-${String(Math.min(dia, maxDia)).padStart(2, "0")}`;
}

export function primeroRecurrenteOcurrencia(frecuencia, inicioISO, vencimientoDia) {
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

export function siguienteRecurrenteOcurrencia(frecuencia, fechaISO, anclaISO, vencimientoDia = null) {
  if (frecuencia === "Diario") return agregarDiasISO(fechaISO, 1);
  if (frecuencia === "Semanal") return agregarDiasISO(fechaISO, 7);
  if (frecuencia === "Quincenal") {
    const [y, m, d] = fechaISO.split("-").map(Number);
    if (d <= 15) return `${y}-${String(m).padStart(2, "0")}-16`;
    const siguiente = agregarMesesClamped(fechaISO, 1);
    return siguiente.slice(0, 8) + "01";
  }
  const mesesPorFrecuencia = { Mensual: 1, Trimestral: 3, Semestral: 6, Anual: 12 };
  const intervalo = mesesPorFrecuencia[frecuencia];
  if (intervalo) {
    const [anclaAno, anclaMes] = anclaISO.split("-").map(Number);
    const [ano, mes] = fechaISO.split("-").map(Number);
    const transcurridoMeses = (ano - anclaAno) * 12 + mes - anclaMes;
    if (Number.isInteger(vencimientoDia) && vencimientoDia >= 1 && vencimientoDia <= 31) {
      return fechaEnMes(anclaAno, anclaMes + transcurridoMeses + intervalo, vencimientoDia);
    }
    return agregarMesesClamped(anclaISO, transcurridoMeses + intervalo);
  }
  return null;
}
