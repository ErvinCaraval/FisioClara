import { verificar, verificarSoloKeys, esSeguroMoneyMonto, esValidoISOFecha } from "./primitives.js";

export function validarAhorros(payload) {
for (const apartado of payload.apartados) {
  verificarSoloKeys(
    apartado,
    new Set([
      "id", "nombre", "tipo", "valor", "base", "destino", "frecuencia",
      "fechaInicio", "primeraAplicacion", "fechaFin", "estado",
      "configuraciones", "deducciones", "entregas"
    ]),
    "apartados"
  );
  verificar(typeof apartado.id === "string" && apartado.id.trim(), "Todo apartado debe tener id.");
  verificar(["porcentaje", "fijo"].includes(apartado.tipo), "Tipo inválido en apartado.");
  if (apartado.base !== undefined) {
    verificar(["a", "b", "c", "d"].includes(apartado.base), "Base inválida en apartado.");
  }
  verificar(Number.isFinite(Number(apartado.valor)) && Number(apartado.valor) > 0, "El valor del apartado debe ser mayor a 0.");
  if (apartado.tipo === "porcentaje") {
    verificar(Number(apartado.valor) <= 100, "El porcentaje del apartado no puede superar 100.");
  }
  if (apartado.configuraciones !== undefined) {
    verificar(
      Array.isArray(apartado.configuraciones) &&
        apartado.configuraciones.every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento)),
      "Historial de configuración inválido en apartado."
    );
    for (const configuracion of apartado.configuraciones) {
      verificarSoloKeys(
        configuracion,
        new Set([
          "id", "fechaEfectiva", "tipo", "valor", "frecuencia", "estado",
          "fechaInicio", "primeraAplicacion", "fechaFin", "base", "destino"
        ]),
        "configuraciones de apartado"
      );
      verificar(esValidoISOFecha(configuracion.fechaEfectiva), "Fecha efectiva inválida en configuración de apartado.");
      verificar(["porcentaje", "fijo"].includes(configuracion.tipo), "Tipo inválido en configuración histórica.");
      verificar(Number.isFinite(Number(configuracion.valor)) && Number(configuracion.valor) > 0, "El valor histórico del apartado debe ser mayor a 0.");
      if (configuracion.tipo === "porcentaje") {
        verificar(Number(configuracion.valor) <= 100, "El porcentaje histórico no puede superar 100%.");
      }
      if (configuracion.frecuencia !== undefined) {
        verificar(
          ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(configuracion.frecuencia),
          "Frecuencia inválida en configuración histórica."
        );
      }
      if (configuracion.estado !== undefined) {
        verificar(["activa", "suspendida", "finalizada"].includes(configuracion.estado), "Estado inválido en configuración histórica.");
      }
    }
  }
  if (apartado.deducciones !== undefined) {
    verificar(
      Array.isArray(apartado.deducciones) &&
        apartado.deducciones.every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento)),
      "Historial de deducciones inválido."
    );
    const deduccionIds = new Set();
    for (const deduccion of apartado.deducciones) {
      verificarSoloKeys(
        deduccion,
        new Set([
          "id", "estado", "frecuencia", "inicio", "fin", "fechaCalculo", "porcentaje",
          "tipo", "valorConfigurado", "ingresos", "gastos", "gananciaNeta", "monto",
          "gananciaReal", "configuracionId", "movimientos"
        ]),
        "deducciones de apartado"
      );
      if (deduccion.movimientos !== undefined) {
        verificar(
          deduccion.movimientos &&
            typeof deduccion.movimientos === "object" &&
            !Array.isArray(deduccion.movimientos),
          "Conteo de movimientos inválido en deducción."
        );
        verificarSoloKeys(
          deduccion.movimientos,
          new Set(["cobrosCount", "gastosCount"]),
          "conteo de movimientos"
        );
      }
      verificar(typeof deduccion.id === "string" && deduccion.id.trim(), "Toda deducción debe tener id.");
      verificar(!deduccionIds.has(deduccion.id), "No puede haber deducciones duplicadas.");
      deduccionIds.add(deduccion.id);
      verificar(esValidoISOFecha(deduccion.inicio) && esValidoISOFecha(deduccion.fin), "Intervalo de deducción inválido.");
      verificar(deduccion.inicio <= deduccion.fin, "El intervalo de deducción no puede estar invertido.");
      verificar(
        esSeguroMoneyMonto(deduccion.monto) && Number(deduccion.monto) >= 0,
        "El importe de la deducción no puede ser negativo ni exceder el rango seguro."
      );
      if (deduccion.porcentaje !== null && deduccion.porcentaje !== undefined) {
        verificar(Number(deduccion.porcentaje) >= 0 && Number(deduccion.porcentaje) <= 100, "Porcentaje de deducción inválido.");
      }
    }
    if (apartado.entregas !== undefined) {
      verificar(Array.isArray(apartado.entregas), "Lista de aportes inválida en apartado.");
      for (const entrega of apartado.entregas) {
        verificar(
          entrega && typeof entrega === "object" && !Array.isArray(entrega),
          "Aporte de apartado inválido."
        );
        verificarSoloKeys(entrega, new Set(["id", "fecha", "monto"]), "aportes de apartado");
      }
    }
  }
  if (apartado.id === "apa_diezmo" && apartado.frecuencia) {
    verificar(
      ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(apartado.frecuencia),
      "Frecuencia inválida en la regla del diezmo."
    );
    if (apartado.estado) {
      verificar(["activa", "suspendida", "finalizada"].includes(apartado.estado), "Estado inválido en el diezmo.");
    }
  }
}

}
