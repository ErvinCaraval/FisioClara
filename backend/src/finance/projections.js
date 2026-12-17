function diferenciaDias(inicio, fin) {
  const inicioMs = Date.parse(`${inicio}T00:00:00Z`);
  const finMs = Date.parse(`${fin}T00:00:00Z`);
  return Math.floor((finMs - inicioMs) / 86_400_000) + 1;
}

function sumarDias(fecha, dias) {
  const fechaMs = Date.parse(`${fecha}T00:00:00Z`);
  if (!Number.isFinite(fechaMs)) return null;
  return new Date(fechaMs + dias * 86_400_000).toISOString().slice(0, 10);
}

function modeloLineal(valores) {
  const cantidad = valores.length;
  const promedioY = valores.reduce((total, valor) => total + valor, 0) / cantidad;
  if (cantidad === 1) {
    return { intercepto: promedioY, pendiente: 0, error: Math.max(Math.abs(promedioY) * 0.25, 1000) };
  }

  const promedioX = (cantidad - 1) / 2;
  let numerador = 0;
  let denominador = 0;
  valores.forEach((valor, indice) => {
    numerador += (indice - promedioX) * (valor - promedioY);
    denominador += (indice - promedioX) ** 2;
  });
  const pendiente = denominador ? numerador / denominador : 0;
  const intercepto = promedioY - pendiente * promedioX;
  const sumaCuadrados = valores.reduce((total, valor, indice) => {
    const diferencia = valor - (intercepto + pendiente * indice);
    return total + diferencia ** 2;
  }, 0);
  return {
    intercepto,
    pendiente,
    error: Math.sqrt(sumaCuadrados / Math.max(1, cantidad - 2))
  };
}

function estimar(modelo, indice, duracionDias) {
  return Math.max(0, Math.round((modelo.intercepto + modelo.pendiente * indice) * duracionDias));
}

function intervaloEstimacion(modelo, estimado, duracionDias) {
  const margen = Math.max(
    Math.round(1.96 * modelo.error * duracionDias),
    Math.round(Math.abs(estimado) * 0.15),
    1000
  );
  return {
    minimo: Math.max(0, estimado - margen),
    maximo: Math.min(Number.MAX_SAFE_INTEGER, estimado + margen)
  };
}

function asignarMovimiento(periodos, porId, movimiento, fecha) {
  if (movimiento.periodoId && porId.has(movimiento.periodoId)) {
    return porId.get(movimiento.periodoId);
  }
  const candidatos = periodos
    .filter((periodo) => fecha >= periodo.inicio && fecha <= periodo.fin)
    .sort((a, b) => diferenciaDias(a.inicio, a.fin) - diferenciaDias(b.inicio, b.fin));
  return candidatos[0] || null;
}

function crearDatosHistoricos(estado, periodos) {
  const porId = new Map(periodos.map((periodo) => [periodo.id, {
    id: periodo.id,
    inicio: periodo.inicio,
    fin: periodo.fin,
    dias: diferenciaDias(periodo.inicio, periodo.fin),
    ingresos: 0,
    gastos: 0,
    gastosPorCategoria: {}
  }]));
  for (const cobro of estado.cobros || []) {
    const periodo = asignarMovimiento(periodos, porId, cobro, cobro.fecha);
    if (periodo) periodo.ingresos += Number(cobro.monto) || 0;
  }
  for (const gasto of estado.otrosGastos || []) {
    if (gasto.estadoPago === "pendiente") continue;
    const fecha = gasto.fechaPago || gasto.fechaOcurrencia || gasto.fecha;
    const periodo = asignarMovimiento(periodos, porId, gasto, fecha);
    if (!periodo) continue;
    const valor = Number(gasto.valor) || 0;
    periodo.gastos += valor;
    const categoria = gasto.categoria || "Sin categoría";
    periodo.gastosPorCategoria[categoria] = (periodo.gastosPorCategoria[categoria] || 0) + valor;
  }
  return periodos.map((periodo) => porId.get(periodo.id));
}

function nivelConfianza(cantidad, erroresRelativos) {
  let nivel = cantidad < 2 ? "Muy baja" : cantidad < 4 ? "Baja" : cantidad < 7 ? "Media" : "Alta";
  if (erroresRelativos > 0.6) {
    nivel = nivel === "Alta" ? "Media" : nivel === "Media" ? "Baja" : "Muy baja";
  }
  return nivel;
}

/**
 * Entrena modelos de regresión lineal sobre períodos cerrados para estimar ingresos, gastos y saldo futuros.
 * @param {Object} estado Estado del usuario con `periodosFinancieros`, `cobros` y `otrosGastos`.
 * @param {number} periodCount Cantidad de períodos cerrados recientes a incluir en el entrenamiento.
 * @param {number} [horizon] Cantidad de períodos futuros a proyectar (1 a 6).
 * @returns {Object} Resultados de proyección, rangos orientativos, nivel de confianza y recomendaciones.
 * @throws {RangeError} Si `periodCount` o `horizon` están fuera del rango permitido.
 */
export function crearProyeccionesFinancieras(estado, periodCount, horizon = 3) {
  const periodosCerrados = (estado.periodosFinancieros || [])
    .filter((periodo) =>
      periodo.estado === "cerrado" &&
      typeof periodo.id === "string" &&
      typeof periodo.inicio === "string" &&
      typeof periodo.fin === "string" &&
      periodo.fin >= periodo.inicio
    )
    .sort((a, b) => a.fin.localeCompare(b.fin) || a.inicio.localeCompare(b.inicio));

  if (periodosCerrados.length === 0) {
    if (periodCount !== 0) {
      throw new RangeError("No hay períodos cerrados disponibles para entrenar el modelo.");
    }
    return {
      model: "regresion_lineal_v1",
      availablePeriodCount: 0,
      trainingPeriodCount: 0,
      horizon,
      confidence: "Muy baja",
      historical: [],
      forecasts: [],
      recommendations: [{
        type: "info",
        title: "Todavía no hay períodos cerrados",
        detail: "Cierra al menos un período para generar una primera referencia."
      }]
    };
  }
  if (!Number.isSafeInteger(periodCount) || periodCount < 1 || periodCount > periodosCerrados.length) {
    throw new RangeError(`Elige entre 1 y ${periodosCerrados.length} períodos cerrados.`);
  }
  if (!Number.isSafeInteger(horizon) || horizon < 1 || horizon > 6) {
    throw new RangeError("El horizonte debe estar entre 1 y 6 períodos.");
  }

  const periodosEntrenamiento = periodosCerrados.slice(-periodCount);
  const historicos = crearDatosHistoricos(estado, periodosEntrenamiento);
  const duracionDias = Math.max(
    1,
    Math.round(historicos
      .map((periodo) => periodo.dias)
      .sort((a, b) => a - b)[Math.floor(periodCount / 2)])
  );
  const valoresIngresoDia = historicos.map((periodo) => periodo.ingresos / periodo.dias);
  const valoresGastoDia = historicos.map((periodo) => periodo.gastos / periodo.dias);
  const modeloIngresos = modeloLineal(valoresIngresoDia);
  const modeloGastos = modeloLineal(valoresGastoDia);
  const erroresRelativos = Math.max(
    modeloIngresos.error / Math.max(1, valoresIngresoDia.reduce((suma, valor) => suma + Math.abs(valor), 0) / periodCount),
    modeloGastos.error / Math.max(1, valoresGastoDia.reduce((suma, valor) => suma + Math.abs(valor), 0) / periodCount)
  );
  const confianza = nivelConfianza(periodCount, erroresRelativos);
  const fechaBase = estado.meta?.hoyISO || periodosEntrenamiento.at(-1).fin;
  const forecasts = Array.from({ length: horizon }, (_, indice) => {
    const periodoIndice = periodCount + indice;
    const ingresos = estimar(modeloIngresos, periodoIndice, duracionDias);
    const gastos = estimar(modeloGastos, periodoIndice, duracionDias);
    const start = sumarDias(fechaBase, 1 + indice * duracionDias);
    return {
      offset: indice + 1,
      label: `Período +${indice + 1}`,
      start,
      end: start ? sumarDias(start, duracionDias - 1) : null,
      ingresos,
      gastos,
      balance: ingresos - gastos,
      ranges: {
        ingresos: intervaloEstimacion(modeloIngresos, ingresos, duracionDias),
        gastos: intervaloEstimacion(modeloGastos, gastos, duracionDias)
      }
    };
  });

  const recommendations = [];
  if (periodCount === 1) {
    recommendations.push({
      type: "info",
      title: "Referencia inicial, no una tendencia",
      detail: "Con un solo período el modelo replica una base y no puede aprender cambios personales. Guarda más períodos para mejorar la proyección."
    });
  } else {
    const siguiente = forecasts[0];
    if (siguiente.balance < 0) {
      recommendations.push({
        type: "warning",
        title: "Posible saldo negativo",
        detail: "La tendencia estima gastos superiores a los ingresos. Revisa los costos previstos y las metas del próximo período."
      });
    }
    if (modeloIngresos.pendiente < 0) {
      recommendations.push({
        type: "income",
        title: "Ingresos con tendencia descendente",
        detail: "El modelo observa una disminución en los ingresos diarios de los períodos seleccionados."
      });
    }

    const categorias = [...new Set(historicos.flatMap((periodo) => Object.keys(periodo.gastosPorCategoria)))];
    const tendenciasCategoria = categorias
      .map((categoria) => {
        const valores = historicos.map((periodo) =>
          (periodo.gastosPorCategoria[categoria] || 0) / periodo.dias
        );
        const modelo = modeloLineal(valores);
        const promedio = valores.reduce((suma, valor) => suma + valor, 0) / periodCount;
        return { categoria, modelo, promedio };
      })
      .filter(({ modelo, promedio }) => modelo.pendiente * duracionDias > Math.max(1000, promedio * 0.15))
      .sort((a, b) => b.modelo.pendiente - a.modelo.pendiente)
      .slice(0, 3);
    for (const { categoria } of tendenciasCategoria) {
      recommendations.push({
        type: "expense",
        title: `Gasto en aumento: ${categoria}`,
        detail: "La tendencia lineal muestra un aumento en esta categoría. Revisa si es un cambio esperado o un costo que puedas ajustar."
      });
    }
    if (recommendations.length === 0) {
      recommendations.push({
        type: "positive",
        title: "Sin alertas de tendencia",
        detail: "Con los períodos seleccionados, el modelo no detecta una señal clara que requiera atención inmediata."
      });
    }
  }

  return {
    model: "regresion_lineal_v1",
    availablePeriodCount: periodosCerrados.length,
    trainingPeriodCount: periodCount,
    horizon,
    targetPeriodDays: duracionDias,
    confidence: confianza,
    historical: historicos.map((periodo) => ({
      id: periodo.id,
      start: periodo.inicio,
      end: periodo.fin,
      days: periodo.dias,
      income: periodo.ingresos,
      expenses: periodo.gastos,
      balance: periodo.ingresos - periodo.gastos
    })),
    forecasts,
    recommendations
  };
}
