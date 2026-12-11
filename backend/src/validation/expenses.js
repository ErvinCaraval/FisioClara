import { verificar, verificarSoloKeys, esSeguroMoneyMonto, esValidoISOFecha } from "./primitives.js";

export function validarGastos(payload, recurrenteGastoIds) {
for (const gasto of payload.otrosGastos) {
  verificarSoloKeys(
    gasto,
    new Set([
      "id", "frecuencia", "categoria", "tipo", "fecha", "fechaOcurrencia",
      "fechaPago", "estadoPago", "valor", "obligacionId", "nota"
    ]),
    "gastos registrados"
  );
  verificar(esValidoISOFecha(gasto.fecha), "Fecha inválida en gasto registrado.");
  verificar(esSeguroMoneyMonto(gasto.valor) && Number(gasto.valor) > 0, "Todo gasto debe ser mayor a $0 y estar dentro del rango seguro.");
  if (gasto.obligacionId !== undefined && gasto.obligacionId !== null && gasto.obligacionId !== "") {
    const obligacion = /^obg_(.+)_(\d{4}-\d{2}-\d{2})$/.exec(gasto.obligacionId);
    verificar(
      obligacion &&
        esValidoISOFecha(obligacion[2]) &&
        recurrenteGastoIds.has(obligacion[1]),
      "El vínculo de obligación debe señalar un gasto recurrente existente y una fecha válida."
    );
  }
  if (gasto.fechaOcurrencia !== undefined) {
    verificar(esValidoISOFecha(gasto.fechaOcurrencia), "Fecha de ocurrencia inválida en gasto registrado.");
  }
  if (gasto.fechaPago !== undefined && gasto.fechaPago !== null && gasto.fechaPago !== "") {
    verificar(esValidoISOFecha(gasto.fechaPago), "Fecha de pago inválida en gasto registrado.");
  }
  if (gasto.estadoPago !== undefined) {
    verificar(["pagado", "pendiente"].includes(gasto.estadoPago), "Estado de pago inválido en gasto registrado.");
    if (gasto.estadoPago === "pagado") {
      verificar(
        esValidoISOFecha(gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha),
        "Todo gasto pagado debe tener una fecha de pago válida."
      );
    }
  }
}

for (const configuracion of payload.gastosRecurrentes || []) {
  verificarSoloKeys(
    configuracion,
    new Set([
      "id", "nombre", "descripcion", "categoria", "frecuencia", "valor",
      "valorEstablecido", "tipoImporte", "fechaInicio", "primeraOcurrencia",
      "fechaFin", "diaVencimiento", "estado", "historial", "tipo"
    ]),
    "gastos recurrentes"
  );
  verificar(typeof configuracion.id === "string" && configuracion.id.trim(), "Toda configuración recurrente debe tener id.");
  verificar(typeof configuracion.nombre === "string" && configuracion.nombre.trim(), "Toda configuración recurrente debe tener nombre.");
  verificar(esValidoISOFecha(configuracion.fechaInicio), "Fecha de inicio inválida en configuración recurrente.");
  if (configuracion.descripcion !== undefined) {
    verificar(typeof configuracion.descripcion === "string" && configuracion.descripcion.length <= 160, "Descripción inválida en configuración recurrente.");
  }
  if (configuracion.primeraOcurrencia !== undefined) {
    verificar(esValidoISOFecha(configuracion.primeraOcurrencia), "Primera ocurrencia inválida en configuración recurrente.");
    verificar(configuracion.primeraOcurrencia >= configuracion.fechaInicio, "La primera ocurrencia no puede preceder la fecha de inicio.");
  }
  if (configuracion.fechaFin !== undefined && configuracion.fechaFin !== null) {
    verificar(esValidoISOFecha(configuracion.fechaFin), "Fecha final inválida en configuración recurrente.");
    verificar(configuracion.fechaFin >= (configuracion.primeraOcurrencia || configuracion.fechaInicio), "La fecha final debe ser posterior a la primera ocurrencia.");
  }
  verificar(esSeguroMoneyMonto(configuracion.valor) && Number(configuracion.valor) > 0, "El importe recurrente debe ser mayor a $0 y estar dentro del rango seguro.");
  if (configuracion.diaVencimiento !== undefined && configuracion.diaVencimiento !== null) {
    verificar(
      Number.isInteger(Number(configuracion.diaVencimiento)) &&
        Number(configuracion.diaVencimiento) >= 1 &&
        Number(configuracion.diaVencimiento) <= 31,
      "El día de vencimiento debe estar entre 1 y 31."
    );
  }
  if (configuracion.tipoImporte !== undefined) {
    verificar(["fijo", "variable"].includes(configuracion.tipoImporte), "Tipo de importe recurrente inválido.");
  }
  if (configuracion.historial !== undefined) {
    verificar(
      Array.isArray(configuracion.historial) &&
        configuracion.historial.every((entrada) => entrada && typeof entrada === "object" && !Array.isArray(entrada)),
      "Historial inválido en configuración recurrente."
    );
    for (const entrada of configuracion.historial) {
      verificarSoloKeys(
        entrada,
        new Set([
          "fechaEfectiva", "fechaInicioAnterior", "primeraOcurrenciaAnterior",
          "fechaFinAnterior", "valorAnterior", "frecuenciaAnterior", "estadoAnterior",
          "diaVencimientoAnterior", "nombreAnterior", "categoriaAnterior",
          "descripcionAnterior", "tipoImporteAnterior"
        ]),
        "historial de gasto recurrente"
      );
      verificar(esValidoISOFecha(entrada.fechaEfectiva), "Fecha efectiva inválida en historial recurrente.");
      if (entrada.fechaInicioAnterior !== undefined) {
        verificar(esValidoISOFecha(entrada.fechaInicioAnterior), "Fecha inicial histórica inválida.");
      }
      if (entrada.primeraOcurrenciaAnterior !== undefined) {
        verificar(esValidoISOFecha(entrada.primeraOcurrenciaAnterior), "Primera ocurrencia histórica inválida.");
      }
      if (entrada.fechaFinAnterior !== undefined && entrada.fechaFinAnterior !== null) {
        verificar(esValidoISOFecha(entrada.fechaFinAnterior), "Fecha final histórica inválida.");
      }
      if (entrada.valorAnterior !== undefined) {
        verificar(esSeguroMoneyMonto(entrada.valorAnterior) && Number(entrada.valorAnterior) > 0, "Importe histórico recurrente inválido.");
      }
      if (entrada.frecuenciaAnterior !== undefined) {
        verificar(
          ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(entrada.frecuenciaAnterior),
          "Frecuencia histórica recurrente inválida."
        );
      }
      if (entrada.estadoAnterior !== undefined) {
        verificar(["activa", "suspendida", "finalizada"].includes(entrada.estadoAnterior), "Estado histórico recurrente inválido.");
      }
      if (entrada.diaVencimientoAnterior !== undefined && entrada.diaVencimientoAnterior !== null) {
        verificar(
          Number.isInteger(Number(entrada.diaVencimientoAnterior)) &&
            Number(entrada.diaVencimientoAnterior) >= 1 &&
            Number(entrada.diaVencimientoAnterior) <= 31,
          "Día de vencimiento histórico inválido."
        );
      }
    }
  }
  verificar(
    ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(configuracion.frecuencia),
    "Frecuencia inválida en configuración recurrente."
  );
}

}
