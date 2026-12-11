const HORA_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function esValidoISOFecha(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  const fecha = new Date(Date.UTC(ano, mes - 1, dia));
  fecha.setUTCFullYear(ano);
  return fecha.getUTCFullYear() === ano && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

export function horaAMinutos(valor) {
  const coincidencia = HORA_PATTERN.exec(String(valor || ""));
  return coincidencia ? Number(coincidencia[1]) * 60 + Number(coincidencia[2]) : null;
}

export function verificar(condition, mensaje) {
  if (!condition) {
    const error = new Error(mensaje);
    error.statusCode = 400;
    throw error;
  }
}

export function verificarSoloKeys(valor, permitidoKeys, etiqueta) {
  for (const clave of Object.keys(valor)) {
    verificar(permitidoKeys.has(clave), `Campo no soportado en ${etiqueta}: ${clave}.`);
  }
}

export function esSeguroMoneyMonto(valor) {
  const monto = Number(valor);
  return Number.isFinite(monto) && Math.abs(monto) <= Number.MAX_SAFE_INTEGER;
}

export function verificarUnicoIds(items, etiqueta) {
  const ids = new Set();
  for (const elemento of items) {
    if (!elemento.id) continue;
    verificar(!ids.has(elemento.id), `Hay ids duplicados en ${etiqueta}: ${elemento.id}.`);
    ids.add(elemento.id);
  }
}
