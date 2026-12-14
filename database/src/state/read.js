import { ESTADO_ESQUEMA_VERSION, obtenerHoyISO } from "./defaults.js";
import { esEstadoEfectivamenteVacio, isoFecha } from "./mapping.js";
import { mapearCitaEstado } from "./read/appointments.js";
import { mapearAuditoriaEstado } from "./read/audit.js";
import { mapearCatalogEstado } from "./read/catalogs.js";
import { mapearGastoEstado } from "./read/expenses.js";
import { mapearPagoEstado } from "./read/payments.js";
import { mapearAhorrosEstado } from "./read/savings.js";

/**
 * Lee el estado relacional completo y lo convierte a la forma de dominio.
 * @param {Object} cliente Conexión PostgreSQL con el search_path del tenant activo.
 * @returns {Promise<{revision:number,updatedAt:string,state:Object}>} Instantánea completa.
 * @throws {Error} Propaga errores de PostgreSQL.
 * @sideeffect Realiza consultas de solo lectura.
 */
export async function leerEstadoInstantanea(cliente) {
  const metaResultado = await cliente.query(
    "SELECT revision, updated_at, demo_data_version, state_schema_version FROM app_state_meta WHERE id = 1"
  );
  const ajustesResultado = await cliente.query("SELECT * FROM application_settings WHERE id = 1");
  const periodicidadResultado = await cliente.query("SELECT * FROM periodicidades ORDER BY module_key");
  const selectorPeriodosResultado = await cliente.query("SELECT * FROM selector_period_configurations ORDER BY period_option");
  const periodicidadPeriodosResultado = await cliente.query(
    "SELECT * FROM periodicidad_period_configurations ORDER BY module_key, period_option"
  );
  const periodosFinancierosResultado = await cliente.query(
    "SELECT * FROM periodos_financieros ORDER BY fecha_inicio DESC, id"
  );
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
      modoPeriodo: row.period_mode || "calendario",
      intervalo: Number(row.period_interval) || 1,
      ajustesPorPeriodo: {},
      ...(row.period_anchor_date ? { fechaAncla: isoFecha(row.period_anchor_date) } : {}),
      ...(row.period_custom_start ? { customStart: isoFecha(row.period_custom_start) } : {}),
      ...(row.period_custom_end ? { customEnd: isoFecha(row.period_custom_end) } : {})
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
  const configuracion = {
    tipoEmpresa: ajustes?.tipo_empresa || "PN",
    recordatorios: [],
    selectorGlobal: {
      opcion: ajustes?.selector_opcion || "1m",
      fechaReferencia: ajustes?.selector_fecha_referencia
        ? isoFecha(ajustes.selector_fecha_referencia)
        : meta.hoyISO,
      modoPeriodo: ajustes?.period_mode || "calendario",
      intervalo: Number(ajustes?.period_interval) || 1,
      ...(ajustes?.period_anchor_date ? { fechaAncla: isoFecha(ajustes.period_anchor_date) } : {}),
      ...(ajustes?.period_custom_start ? { customStart: isoFecha(ajustes.period_custom_start) } : {}),
      ...(ajustes?.period_custom_end ? { customEnd: isoFecha(ajustes.period_custom_end) } : {}),
      ajustesPorPeriodo: ajustesSelectorPorPeriodo
    },
    periodicidades
  };

  const servicios = await cliente.query("SELECT * FROM servicios ORDER BY sort_order");
  const pacientes = await cliente.query("SELECT * FROM pacientes ORDER BY sort_order");
  const pacienteServicios = await cliente.query("SELECT * FROM paciente_servicios ORDER BY paciente_id, sort_order");
  const citaSeries = await cliente.query(
    "SELECT id, fecha_inicio, frecuencia_semanas, fin_tipo, fin_cantidad, fin_fecha FROM series_citas ORDER BY id"
  );
  const citaSeriesDias = await cliente.query(
    "SELECT serie_id, dia_semana FROM serie_cita_dias ORDER BY serie_id, dia_semana"
  );
  const citas = await cliente.query("SELECT * FROM citas ORDER BY sort_order");
  const citaServicios = await cliente.query("SELECT * FROM cita_servicios ORDER BY cita_id, sort_order");
  const pagos = await cliente.query("SELECT * FROM cobros ORDER BY sort_order");
  const asignaciones = await cliente.query("SELECT * FROM asignaciones_cobro ORDER BY cobro_id, sort_order");
  const categorias = await cliente.query("SELECT * FROM categorias_gastos ORDER BY sort_order");
  const otroGastos = await cliente.query(
    "SELECT og.*, cg.nombre AS categoria_nombre, cg.tipo AS categoria_tipo FROM otros_gastos og JOIN categorias_gastos cg ON cg.id = og.categoria_id ORDER BY og.sort_order"
  );
  const gastosRecurrentes = await cliente.query(
    "SELECT gr.*, cg.nombre AS categoria_nombre FROM gastos_recurrentes gr JOIN categorias_gastos cg ON cg.id = gr.categoria_id ORDER BY gr.sort_order"
  );
  const ocurrenciasRecurrentes = await cliente.query(
    "SELECT gasto_recurrente_id, fecha, gasto_id, omitida FROM gastos_recurrentes_ocurrencias ORDER BY gasto_recurrente_id, fecha"
  );
  const apartados = await cliente.query("SELECT * FROM apartados ORDER BY sort_order");
  const apartadoConfigs = await cliente.query("SELECT * FROM configuraciones_apartado ORDER BY apartado_id, sort_order");
  const deducciones = await cliente.query("SELECT * FROM deducciones_apartado ORDER BY apartado_id, sort_order");
  const deliveries = await cliente.query("SELECT * FROM entregas_apartado ORDER BY apartado_id, sort_order");
  const audits = await cliente.query("SELECT * FROM auditoria ORDER BY sort_order");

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
    ...mapearPagoEstado({ payments: pagos, allocationsByPayment: asignacionesPorPago }),
    ...mapearGastoEstado({
      otherExpenses: otroGastos,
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
