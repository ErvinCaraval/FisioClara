const HORA_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function esValidoISOFecha(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split("-").map(Number);
  if (ano < 1) return false;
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

export function verificarTexto(valor, etiqueta, { requerido = false } = {}) {
  verificar(typeof valor === "string" && !valor.includes("\0"), `${etiqueta} debe ser texto válido.`);
  if (requerido) verificar(valor.trim().length > 0, `${etiqueta} es obligatorio.`);
}

export function verificarBooleano(valor, etiqueta) {
  verificar(typeof valor === "boolean", `${etiqueta} debe ser booleano.`);
}

export function verificarNumero(valor, etiqueta, { minimo = -Infinity, maximo = Infinity } = {}) {
  const rango =
    minimo === -Infinity && maximo === Infinity
      ? "finito"
      : `mayor o igual a ${minimo}${maximo === Infinity ? "" : ` y menor o igual a ${maximo}`}`;
  verificar(typeof valor === "number" && Number.isFinite(valor) && valor >= minimo && valor <= maximo, `${etiqueta} debe ser un número ${rango}.`);
}

export function verificarImporte(valor, etiqueta, { minimo = Number.MIN_SAFE_INTEGER, maximo = Number.MAX_SAFE_INTEGER } = {}) {
  verificar(
    typeof valor === "number" &&
      Number.isSafeInteger(valor) &&
      valor >= minimo &&
      valor <= maximo,
    `${etiqueta} debe ser un importe entero seguro entre ${minimo} y ${maximo}.`
  );
}

export function esSeguroMoneyMonto(valor) {
  return typeof valor === "number" && Number.isSafeInteger(valor);
}

export function verificarUnicoIds(items, etiqueta) {
  const ids = new Set();
  for (const elemento of items) {
    if (!elemento.id) continue;
    verificar(!ids.has(elemento.id), `Hay ids duplicados en ${etiqueta}: ${elemento.id}.`);
    ids.add(elemento.id);
  }
}
