import { ESTADO_ESQUEMA_VERSION, obtenerHoyISO } from "./defaults.js";
import { esEstadoEfectivamenteVacio, isoFecha } from "./mapping.js";
import { mapearCitaEstado } from "./read/appointments.js";
import { mapearAuditoriaEstado } from "./read/audit.js";
import { mapearCatalogEstado } from "./read/catalogs.js";
import { mapearGastoEstado } from "./read/expenses.js";
import { mapearFuentesIngresosEstado } from "./read/income-sources.js";
import { mapearPagoEstado } from "./read/payments.js";
import { mapearAhorrosEstado } from "./read/savings.js";

function esAjustePeriodoPredeterminado(ajuste) {
  return ajuste.modoPeriodo === "calendario"
    && ajuste.intervalo === 1
    && !ajuste.fechaAncla
    && !ajuste.customStart
    && !ajuste.customEnd;
}

/**
 * Lee el estado relacional completo y lo convierte a la forma de dominio.
 * @param {Object} cliente Conexión PostgreSQL con el search_path del tenant activo.
 * @returns {Promise<{revision:number,updatedAt:string,state:Object}>} Instantánea completa.
 * @throws {Error} Propaga errores de PostgreSQL.
 * @sideeffect Realiza consultas de solo lectura.
 */
export async function leerEstadoInstantanea(cliente) {
  const [
    metaResultado,
    ajustesResultado,
    personalizacionAnteriorResultado,
    periodicidadResultado,
    selectorPeriodosResultado,
    periodicidadPeriodosResultado,
    periodosFinancierosResultado,
    servicios,
    pacientes,
    pacienteServicios,
    citaSeries,
    citaSeriesDias,
    citas,
    citaServicios,
    pagos,
    fuentesIngresos,
    asignaciones,
    categorias,
    otroGastos,
    formulasGasto,
    variablesFormulaGasto,
    gastosRecurrentes,
    ocurrenciasRecurrentes,
    apartados,
    apartadoConfigs,
    deducciones,
    deliveries,
    audits
  ] = await cliente.query(`
    SELECT revision, updated_at, demo_data_version, state_schema_version FROM app_state_meta WHERE id = 1;
    SELECT * FROM application_settings WHERE id = 1;
    SELECT * FROM period_customization_snapshots WHERE id = 1;
    SELECT * FROM periodicidades ORDER BY module_key;
    SELECT * FROM selector_period_configurations ORDER BY period_option;
    SELECT * FROM periodicidad_period_configurations ORDER BY module_key, period_option;
    SELECT * FROM periodos_financieros ORDER BY fecha_inicio DESC, id;
    SELECT * FROM servicios ORDER BY sort_order;
    SELECT * FROM pacientes ORDER BY sort_order;
    SELECT * FROM paciente_servicios ORDER BY paciente_id, sort_order;
    SELECT id, fecha_inicio, frecuencia_semanas, fin_tipo, fin_cantidad, fin_fecha FROM series_citas ORDER BY id;
    SELECT serie_id, dia_semana FROM serie_cita_dias ORDER BY serie_id, dia_semana;
    SELECT * FROM citas ORDER BY sort_order;
    SELECT * FROM cita_servicios ORDER BY cita_id, sort_order;
    SELECT * FROM cobros ORDER BY sort_order;
    SELECT * FROM fuentes_ingresos ORDER BY sort_order;
    SELECT * FROM asignaciones_cobro ORDER BY cobro_id;
    SELECT * FROM categorias_gastos ORDER BY sort_order;
    SELECT og.*, cg.nombre AS categoria_nombre, cg.tipo AS categoria_tipo FROM otros_gastos og JOIN categorias_gastos cg ON cg.id = og.categoria_id ORDER BY og.sort_order;
    SELECT * FROM formulas_gasto ORDER BY gasto_id;
    SELECT * FROM variables_formula_gasto ORDER BY gasto_id, nombre;
    SELECT gr.*, cg.nombre AS categoria_nombre FROM gastos_recurrentes gr JOIN categorias_gastos cg ON cg.id = gr.categoria_id ORDER BY gr.sort_order;
    SELECT gasto_recurrente_id, fecha, gasto_id, omitida FROM gastos_recurrentes_ocurrencias ORDER BY gasto_recurrente_id, fecha;
    SELECT * FROM apartados ORDER BY sort_order;
    SELECT * FROM configuraciones_apartado ORDER BY apartado_id, sort_order;
    SELECT * FROM deducciones_apartado ORDER BY apartado_id, sort_order;
    SELECT * FROM entregas_apartado ORDER BY apartado_id, sort_order;
    SELECT * FROM auditoria ORDER BY sort_order;
  `);
  const ajustes = ajustesResultado.rows[0];
  const metaRow = metaResultado.rows[0];
  const meta = {
    demoDataVersion: metaRow ? Number(metaRow.demo_data_version) : 6,
    schemaVersion: metaRow ? Number(metaRow.state_schema_version) : ESTADO_ESQUEMA_VERSION,
    hoyISO: obtenerHoyISO()
  };
  const periodicidades = Object.fromEntries(periodicidadResultado.rows.map((row) => [
    row.module_key,
    {
      nombre: row.nombre,
      opcion: row.opcion,
      estado: row.estado,
      ...(row.es_legal_mixta ? { esLegalMixta: true } : {}),
      modoPeriodo: "calendario",
      intervalo: 1,
      ajustesPorPeriodo: {}
    }
  ]));
  for (const row of periodicidadPeriodosResultado.rows) {
    const periodicidad = periodicidades[row.module_key];
    if (!periodicidad) continue;
    periodicidad.ajustesPorPeriodo ||= {};
    periodicidad.ajustesPorPeriodo[row.period_option] = {
      modoPeriodo: row.period_mode,
      intervalo: Number(row.period_interval),
      fechaAncla: row.period_anchor_date ? isoFecha(row.period_anchor_date) : null,
      customStart: row.period_custom_start ? isoFecha(row.period_custom_start) : null,
      customEnd: row.period_custom_end ? isoFecha(row.period_custom_end) : null
    };
  }
  for (const periodicidad of Object.values(periodicidades)) {
    const ajusteActivo = periodicidad.ajustesPorPeriodo[periodicidad.opcion];
    if (!ajusteActivo) continue;
    if (esAjustePeriodoPredeterminado(ajusteActivo)) {
      delete periodicidad.ajustesPorPeriodo[periodicidad.opcion];
    } else {
      periodicidad.modoPeriodo = ajusteActivo.modoPeriodo;
      periodicidad.intervalo = ajusteActivo.intervalo;
      if (ajusteActivo.fechaAncla) periodicidad.fechaAncla = ajusteActivo.fechaAncla;
      if (ajusteActivo.customStart) periodicidad.customStart = ajusteActivo.customStart;
      if (ajusteActivo.customEnd) periodicidad.customEnd = ajusteActivo.customEnd;
    }
  }
  const ajustesSelectorPorPeriodo = Object.fromEntries(selectorPeriodosResultado.rows.map((row) => [
    row.period_option,
    {
      modoPeriodo: row.period_mode,
      intervalo: Number(row.period_interval),
      fechaAncla: row.period_anchor_date ? isoFecha(row.period_anchor_date) : null,
      customStart: row.period_custom_start ? isoFecha(row.period_custom_start) : null,
      customEnd: row.period_custom_end ? isoFecha(row.period_custom_end) : null
    }
  ]));
  const selectorOpcion = ajustes?.selector_opcion || "1m";
  const selectorAjusteActivo = ajustesSelectorPorPeriodo[selectorOpcion] || {
    modoPeriodo: "calendario",
    intervalo: 1
  };
  if (esAjustePeriodoPredeterminado(selectorAjusteActivo)) {
    delete ajustesSelectorPorPeriodo[selectorOpcion];
  }
  const snapshotPersonalizacionAnterior = personalizacionAnteriorResultado.rows[0];
  let selectorAnteriorPersonalizacion = null;
  if (snapshotPersonalizacionAnterior) {
    const opcionAnterior = snapshotPersonalizacionAnterior.period_option;
    const ajustesAnteriores = { ...ajustesSelectorPorPeriodo };
    if (snapshotPersonalizacionAnterior.has_period_option_adjustment) {
      ajustesAnteriores[opcionAnterior] = {
        modoPeriodo: snapshotPersonalizacionAnterior.period_mode,
        intervalo: Number(snapshotPersonalizacionAnterior.period_interval),
        fechaAncla: snapshotPersonalizacionAnterior.period_anchor_date
          ? isoFecha(snapshotPersonalizacionAnterior.period_anchor_date)
          : null,
        customStart: snapshotPersonalizacionAnterior.period_custom_start
          ? isoFecha(snapshotPersonalizacionAnterior.period_custom_start)
          : null,
        customEnd: snapshotPersonalizacionAnterior.period_custom_end
          ? isoFecha(snapshotPersonalizacionAnterior.period_custom_end)
          : null
      };
    } else {
      delete ajustesAnteriores[opcionAnterior];
    }
    selectorAnteriorPersonalizacion = {
      opcion: opcionAnterior,
      fechaReferencia: isoFecha(snapshotPersonalizacionAnterior.selector_fecha_referencia),
      modoPeriodo: snapshotPersonalizacionAnterior.period_mode,
      intervalo: Number(snapshotPersonalizacionAnterior.period_interval),
      ...(snapshotPersonalizacionAnterior.period_anchor_date
        ? { fechaAncla: isoFecha(snapshotPersonalizacionAnterior.period_anchor_date) }
        : {}),
      ...(snapshotPersonalizacionAnterior.period_custom_start
        ? { customStart: isoFecha(snapshotPersonalizacionAnterior.period_custom_start) }
        : {}),
      ...(snapshotPersonalizacionAnterior.period_custom_end
        ? { customEnd: isoFecha(snapshotPersonalizacionAnterior.period_custom_end) }
        : {}),
      ajustesPorPeriodo: ajustesAnteriores
    };
  }
  const configuracion = {
    tipoEmpresa: ajustes?.tipo_empresa || "PN",
    recordatorios: [],
    periodCustomizationLock: ajustes?.period_customization_lock || null,
    periodCustomizationPrevious: selectorAnteriorPersonalizacion,
    selectorGlobal: {
      opcion: selectorOpcion,
      fechaReferencia: ajustes?.selector_fecha_referencia
        ? isoFecha(ajustes.selector_fecha_referencia)
        : meta.hoyISO,
      modoPeriodo: selectorAjusteActivo.modoPeriodo,
      intervalo: selectorAjusteActivo.intervalo,
      ...(selectorAjusteActivo.fechaAncla ? { fechaAncla: selectorAjusteActivo.fechaAncla } : {}),
      ...(selectorAjusteActivo.customStart ? { customStart: selectorAjusteActivo.customStart } : {}),
      ...(selectorAjusteActivo.customEnd ? { customEnd: selectorAjusteActivo.customEnd } : {}),
      ajustesPorPeriodo: ajustesSelectorPorPeriodo
    },
    periodicidades
  };

  const grupoPor = (rows, clave) => {
    const agrupado = new Map();
    for (const row of rows) {
      const grupo = agrupado.get(row[clave]) || [];
      grupo.push(row);
      agrupado.set(row[clave], grupo);
    }
    return agrupado;
  };
  const pacientesPorIdentificador = grupoPor(pacienteServicios.rows, "paciente_id");
  const diasSemanaPorSeries = grupoPor(citaSeriesDias.rows, "serie_id");
  const serviciosPorCita = grupoPor(citaServicios.rows, "cita_id");
  const asignacionesPorPago = grupoPor(asignaciones.rows, "cobro_id");
  const configsPorApartado = grupoPor(apartadoConfigs.rows, "apartado_id");
  const deduccionesPorApartado = grupoPor(deducciones.rows, "apartado_id");
  const deliveriesPorApartado = grupoPor(deliveries.rows, "apartado_id");

  const estado = {
    ...mapearCatalogEstado({ categories: categorias, services: servicios, patients: pacientes, patientsById: pacientesPorIdentificador }),
    meta,
    config: configuracion,
    ...mapearCitaEstado({ appointmentSeries: citaSeries, weekdaysBySeries: diasSemanaPorSeries, appointments: citas, servicesByAppointment: serviciosPorCita }),
    ...mapearFuentesIngresosEstado(fuentesIngresos),
    ...mapearPagoEstado({ payments: pagos, allocationsByPayment: asignacionesPorPago }),
    ...mapearGastoEstado({
      otherExpenses: otroGastos,
      expenseFormulas: formulasGasto,
      formulaVariables: variablesFormulaGasto,
      recurringExpenses: gastosRecurrentes,
      recurringOccurrences: ocurrenciasRecurrentes
    }),
    periodosFinancieros: periodosFinancierosResultado.rows.map((row) => ({
      id: row.id,
      opcion: row.opcion,
      etiqueta: row.etiqueta,
      inicio: isoFecha(row.fecha_inicio),
      fin: isoFecha(row.fecha_fin),
      estado: row.estado,
      cerradoEn: row.cerrado_en ? row.cerrado_en.toISOString() : null
    })),
    ...mapearAhorrosEstado({ apartados, configsByApartado: configsPorApartado, deductionsByApartado: deduccionesPorApartado, deliveriesByApartado: deliveriesPorApartado }),
    ...mapearAuditoriaEstado(audits)
  };

  if (!metaRow) throw new Error("PostgreSQL no tiene inicializada la revisión del estado.");
  const instantanea = {
    revision: Number(metaRow.revision),
    updatedAt: metaRow.updated_at.toISOString(),
    isEmpty: esEstadoEfectivamenteVacio(estado),
    state: estado
  };
  return instantanea;
}
