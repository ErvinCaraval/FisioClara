import { obtenerHoyISO } from "./defaults.js";
import { esEstadoEfectivamenteVacio, isoFecha } from "./mapping.js";
import { mapearCitaEstado } from "./read/appointments.js";
import { mapearAuditoriaEstado } from "./read/audit.js";
import { mapearCatalogEstado } from "./read/catalogs.js";
import { mapearGastoEstado } from "./read/expenses.js";
import { mapearPagoEstado } from "./read/payments.js";
import { mapearAhorrosEstado } from "./read/savings.js";

export async function leerEstadoInstantanea(cliente) {
  const metaResultado = await cliente.query(
    "SELECT revision, updated_at, demo_data_version, state_schema_version FROM app_state_meta WHERE id = 1"
  );
  const ajustesResultado = await cliente.query("SELECT * FROM application_settings WHERE id = 1");
  const periodicidadResultado = await cliente.query("SELECT * FROM periodicidades ORDER BY module_key");
  const ajustes = ajustesResultado.rows[0];
  const metaRow = metaResultado.rows[0];
  const meta = {
    demoDataVersion: metaRow ? Number(metaRow.demo_data_version) : 6,
    schemaVersion: metaRow ? Number(metaRow.state_schema_version) : 6,
    hoyISO: obtenerHoyISO()
  };
  const periodicidades = Object.fromEntries(periodicidadResultado.rows.map((row) => [
    row.module_key,
    {
      nombre: row.nombre,
      opcion: row.opcion,
      estado: row.estado,
      ...(row.es_legal_mixta ? { esLegalMixta: true } : {})
    }
  ]));
  const configuracion = {
    tipoEmpresa: ajustes?.tipo_empresa || "PN",
    recordatorios: [],
    selectorGlobal: {
      opcion: ajustes?.selector_opcion || "1m",
      fechaReferencia: ajustes?.selector_fecha_referencia
        ? isoFecha(ajustes.selector_fecha_referencia)
        : meta.hoyISO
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
  const recurrenteGastos = await cliente.query(
    "SELECT gr.*, cg.nombre AS categoria_nombre, cg.tipo AS categoria_tipo FROM gastos_recurrentes gr JOIN categorias_gastos cg ON cg.id = gr.categoria_id ORDER BY gr.sort_order"
  );
  const recurrenteHistorial = await cliente.query(
    "SELECT * FROM historial_gastos_recurrentes ORDER BY gasto_recurrente_id, sort_order"
  );
  const otroGastos = await cliente.query(
    "SELECT og.*, cg.nombre AS categoria_nombre, cg.tipo AS categoria_tipo FROM otros_gastos og JOIN categorias_gastos cg ON cg.id = og.categoria_id ORDER BY og.sort_order"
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
  const historialPorRecurrente = grupoPor(recurrenteHistorial.rows, "gasto_recurrente_id");
  const configsPorApartado = grupoPor(apartadoConfigs.rows, "apartado_id");
  const deduccionesPorApartado = grupoPor(deducciones.rows, "apartado_id");
  const deliveriesPorApartado = grupoPor(deliveries.rows, "apartado_id");

  const estado = {
    ...mapearCatalogEstado({ categories: categorias, services: servicios, patients: pacientes, patientsById: pacientesPorIdentificador }),
    meta,
    config: configuracion,
    ...mapearCitaEstado({ appointmentSeries: citaSeries, weekdaysBySeries: diasSemanaPorSeries, appointments: citas, servicesByAppointment: serviciosPorCita }),
    ...mapearPagoEstado({ payments: pagos, allocationsByPayment: asignacionesPorPago }),
    ...mapearGastoEstado({ otherExpenses: otroGastos, recurringExpenses: recurrenteGastos, historyByRecurring: historialPorRecurrente }),
    ...mapearAhorrosEstado({ apartados, configsByApartado: configsPorApartado, deductionsByApartado: deduccionesPorApartado, deliveriesByApartado: deliveriesPorApartado }),
    obligaciones: [],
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
