import {
  verificar,
  verificarSoloKeys,
  verificarTexto,
  verificarNumero,
  verificarImporte,
  esValidoISOFecha
} from "./primitives.js";

/**
 * Valida reglas de apartados, diezmo, historial de configuraciones, deducciones y entregas.
 * @param {Object} payload Estado completo a validar.
 * @returns {void}
 * @throws {Error} Error HTTP `400` si hay importes, fechas o vínculos inconsistentes.
 */
export function validarAhorros(payload) {
const configuracionIds = new Set();
const deduccionIds = new Set();
const entregaIds = new Set();
for (const apartado of payload.apartados) {
  const configuracionIdsPorApartado = new Set();
  verificarSoloKeys(
    apartado,
    new Set([
      "id", "nombre", "tipo", "valor", "base", "destino", "frecuencia",
      "fechaInicio", "primeraAplicacion", "fechaFin", "estado",
      "configuraciones", "deducciones", "entregas"
    ]),
    "apartados"
  );
  verificarTexto(apartado.id, "El id del apartado", { requerido: true });
  verificarTexto(apartado.nombre, `El nombre del apartado ${apartado.id}`, { requerido: true });
  verificar(/\p{L}/u.test(apartado.nombre), `El nombre del apartado ${apartado.id} debe incluir letras.`);
  verificar(["porcentaje", "fijo"].includes(apartado.tipo), "Tipo inválido en apartado.");
  if (apartado.base !== undefined) {
    verificar(["a", "b", "c", "d"].includes(apartado.base), "Base inválida en apartado.");
  }
  verificarNumero(apartado.valor, `Valor del apartado ${apartado.id}`, { minimo: 0.0000000001 });
  if (apartado.tipo === "porcentaje") {
    verificar(Number(apartado.valor) <= 100, "El porcentaje del apartado no puede superar 100.");
  } else {
    verificar(Number.isSafeInteger(apartado.valor), `El importe fijo del apartado ${apartado.id} debe ser un entero seguro.`);
  }
  if (apartado.destino !== undefined) verificarTexto(apartado.destino, `Destino del apartado ${apartado.id}`);
  if (apartado.frecuencia !== undefined) {
    verificar(
      ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(apartado.frecuencia),
      `Frecuencia inválida en apartado ${apartado.id}.`
    );
  }
  if (apartado.estado !== undefined) {
    verificar(["activa", "suspendida", "finalizada"].includes(apartado.estado), `Estado inválido en apartado ${apartado.id}.`);
  }
  for (const clave of ["fechaInicio", "primeraAplicacion", "fechaFin"]) {
    if (apartado[clave] !== undefined && apartado[clave] !== null && apartado[clave] !== "") {
      verificar(esValidoISOFecha(apartado[clave]), `${clave} inválida en apartado ${apartado.id}.`);
    }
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
      if (configuracion.id !== undefined) {
        verificarTexto(configuracion.id, "El id de configuración de apartado", { requerido: true });
        verificar(configuracion.id !== apartado.id, "El id de una configuración no puede coincidir con el id del apartado.");
        verificar(!configuracionIds.has(configuracion.id), `Hay ids de configuración de apartado duplicados: ${configuracion.id}.`);
        configuracionIds.add(configuracion.id);
        configuracionIdsPorApartado.add(configuracion.id);
      }
      verificar(esValidoISOFecha(configuracion.fechaEfectiva), "Fecha efectiva inválida en configuración de apartado.");
      verificar(["porcentaje", "fijo"].includes(configuracion.tipo), "Tipo inválido en configuración histórica.");
      verificarNumero(configuracion.valor, "Valor histórico del apartado", { minimo: 0.0000000001 });
      if (configuracion.tipo === "porcentaje") {
        verificar(Number(configuracion.valor) <= 100, "El porcentaje histórico no puede superar 100%.");
      } else {
        verificar(Number.isSafeInteger(configuracion.valor), "El importe fijo histórico debe ser un entero seguro.");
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
      for (const clave of ["fechaInicio", "primeraAplicacion", "fechaFin"]) {
        if (configuracion[clave] !== undefined && configuracion[clave] !== null && configuracion[clave] !== "") {
          verificar(esValidoISOFecha(configuracion[clave]), `${clave} inválida en configuración de apartado.`);
        }
      }
      if (configuracion.base !== undefined && configuracion.base !== null) {
        verificar(["a", "b", "c", "d"].includes(configuracion.base), "Base inválida en configuración histórica.");
      }
      if (configuracion.destino !== undefined && configuracion.destino !== null) {
        verificarTexto(configuracion.destino, "Destino inválido en configuración histórica.");
      }
    }
  }
  if (apartado.deducciones !== undefined) {
    verificar(
      Array.isArray(apartado.deducciones) &&
        apartado.deducciones.every((elemento) => elemento && typeof elemento === "object" && !Array.isArray(elemento)),
      "Historial de deducciones inválido."
    );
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
      verificarTexto(deduccion.id, "El id de la deducción", { requerido: true });
      verificar(!deduccionIds.has(deduccion.id), "No puede haber deducciones duplicadas.");
      deduccionIds.add(deduccion.id);
      verificar(esValidoISOFecha(deduccion.inicio) && esValidoISOFecha(deduccion.fin), "Intervalo de deducción inválido.");
      verificar(deduccion.inicio <= deduccion.fin, "El intervalo de deducción no puede estar invertido.");
      verificarImporte(deduccion.monto, "El importe de la deducción", { minimo: 0 });
      if (deduccion.porcentaje !== null && deduccion.porcentaje !== undefined) {
        verificarNumero(deduccion.porcentaje, "Porcentaje de deducción", { minimo: 0, maximo: 100 });
      }
      if (deduccion.estado !== undefined && deduccion.estado !== null) {
        verificar(["definitivo", "pendiente", "cerrado"].includes(deduccion.estado), "Estado de deducción inválido.");
      }
      if (deduccion.frecuencia !== undefined && deduccion.frecuencia !== null) {
        verificar(
          ["Diario", "Semanal", "Quincenal", "Mensual", "Trimestral", "Semestral", "Anual"].includes(deduccion.frecuencia),
          "Frecuencia de deducción inválida."
        );
      }
      if (deduccion.tipo !== undefined && deduccion.tipo !== null) {
        verificar(["porcentaje", "fijo"].includes(deduccion.tipo), "Tipo de deducción inválido.");
      }
      if (deduccion.configuracionId !== undefined && deduccion.configuracionId !== null) {
        verificarTexto(deduccion.configuracionId, "Id de configuración de deducción", { requerido: true });
        verificar(
          deduccion.configuracionId === apartado.id ||
            configuracionIdsPorApartado.has(deduccion.configuracionId),
          `La deducción ${deduccion.id} referencia una configuración ajena o inexistente.`
        );
      }
      for (const clave of ["ingresos", "gastos", "gananciaNeta", "gananciaReal"]) {
        if (deduccion[clave] !== undefined && deduccion[clave] !== null) {
          verificarImporte(deduccion[clave], `${clave} de deducción`);
        }
      }
      if (deduccion.valorConfigurado !== undefined && deduccion.valorConfigurado !== null) {
        verificarNumero(deduccion.valorConfigurado, "Valor configurado de deducción", { minimo: 0 });
      }
      if (deduccion.fechaCalculo !== undefined && deduccion.fechaCalculo !== null && deduccion.fechaCalculo !== "") {
        verificar(esValidoISOFecha(deduccion.fechaCalculo), "Fecha de cálculo inválida en deducción.");
      }
      if (deduccion.movimientos !== undefined) {
        for (const clave of ["cobrosCount", "gastosCount"]) {
          if (deduccion.movimientos[clave] !== undefined) {
            verificar(
              Number.isSafeInteger(deduccion.movimientos[clave]) && deduccion.movimientos[clave] >= 0,
              `Conteo inválido: ${clave}.`
            );
          }
        }
      }
    }
  }
  if (apartado.entregas !== undefined) {
    verificar(
      Array.isArray(apartado.entregas) &&
        apartado.entregas.every((entrega) => entrega && typeof entrega === "object" && !Array.isArray(entrega)),
      "Lista de aportes inválida en apartado."
    );
    for (const entrega of apartado.entregas) {
      verificarSoloKeys(
        entrega,
        new Set(["id", "fecha", "monto", "periodoId", "nombreRegla"]),
        "aportes de apartado"
      );
      verificarTexto(entrega.id, "El id del aporte", { requerido: true });
      verificar(!entregaIds.has(entrega.id), `Hay ids de aportes duplicados: ${entrega.id}.`);
      entregaIds.add(entrega.id);
      verificar(esValidoISOFecha(entrega.fecha), `Fecha inválida en aporte ${entrega.id}.`);
      verificarImporte(entrega.monto, `Monto del aporte ${entrega.id}`, { minimo: 1 });
      if (entrega.periodoId !== undefined && entrega.periodoId !== null) {
        verificarTexto(entrega.periodoId, `El período del aporte ${entrega.id}`, { requerido: true });
      }
      if (entrega.nombreRegla !== undefined) {
        verificarTexto(entrega.nombreRegla, `El nombre de regla del aporte ${entrega.id}`, { requerido: true });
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
