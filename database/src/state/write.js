import { ESTADO_ESQUEMA_VERSION, obtenerHoyISO } from "./defaults.js";
import { escribirCitas } from "./write/appointments.js";
import { escribirAudits } from "./write/audit.js";
import { escribirCatalogs } from "./write/catalogs.js";
import {
  escribirGastos,
  escribirGastosRecurrentes,
  escribirOcurrenciasGastosRecurrentes
} from "./write/expenses.js";
import { escribirFuentesIngresos } from "./write/income-sources.js";
import { escribirPagos } from "./write/payments.js";
import { escribirAhorros } from "./write/savings.js";

function ajustesPeriodoPersistibles(periodo) {
  const opcionActiva = periodo.opcion || "1m";
  return {
    ...(periodo.ajustesPorPeriodo || {}),
    [opcionActiva]: {
      modoPeriodo: periodo.modoPeriodo || "calendario",
      intervalo: periodo.intervalo || 1,
      fechaAncla: periodo.fechaAncla || null,
      customStart: periodo.customStart || null,
      customEnd: periodo.customEnd || null
    }
  };
}

async function escribirPersonalizacionPeriodo(cliente, estado) {
  const configuracion = estado.config || {};
  const selector = configuracion.selectorGlobal || {};
  await cliente.query(
    `INSERT INTO application_settings
       (id, tipo_empresa, selector_opcion, selector_fecha_referencia,
        period_customization_lock)
       VALUES (1, $1, $2, $3, $4)
     ON CONFLICT (id) DO UPDATE SET
       tipo_empresa = EXCLUDED.tipo_empresa,
       selector_opcion = EXCLUDED.selector_opcion,
       selector_fecha_referencia = EXCLUDED.selector_fecha_referencia,
       period_customization_lock = EXCLUDED.period_customization_lock`,
    [
      configuracion.tipoEmpresa || "PN",
      selector.opcion || "1m",
      selector.fechaReferencia || estado.meta?.hoyISO || obtenerHoyISO(),
      configuracion.periodCustomizationLock || null
    ]
  );
  await cliente.query("DELETE FROM period_customization_snapshots WHERE id = 1");
  const selectorAnterior = configuracion.periodCustomizationPrevious;
  if (selectorAnterior) {
    const ajusteAnterior = selectorAnterior.ajustesPorPeriodo?.[selectorAnterior.opcion];
    const configuracionAnterior = ajusteAnterior || selectorAnterior;
    await cliente.query(
      `INSERT INTO period_customization_snapshots
         (id, period_option, selector_fecha_referencia, period_mode, period_interval,
          period_anchor_date, period_custom_start, period_custom_end,
          has_period_option_adjustment)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        selectorAnterior.opcion,
        selectorAnterior.fechaReferencia || estado.meta?.hoyISO || obtenerHoyISO(),
        configuracionAnterior.modoPeriodo || "calendario",
        configuracionAnterior.intervalo || 1,
        configuracionAnterior.fechaAncla || null,
        configuracionAnterior.customStart || null,
        configuracionAnterior.customEnd || null,
        Boolean(ajusteAnterior)
      ]
    );
  }
  await cliente.query("DELETE FROM selector_period_configurations");
  for (const [opcion, ajuste] of Object.entries(ajustesPeriodoPersistibles(selector))) {
    await cliente.query(
      `INSERT INTO selector_period_configurations
         (period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        opcion, ajuste.modoPeriodo || "calendario", ajuste.intervalo || 1, ajuste.fechaAncla || null,
        ajuste.customStart || null, ajuste.customEnd || null
      ]
    );
  }
}

export async function escribirPersonalizacionPeriodoInternal(cliente, estado, revision) {
  const actualizadoEn = new Date();
  await escribirPersonalizacionPeriodo(cliente, estado);
  await cliente.query(
    `UPDATE app_state_meta
     SET revision = $1, updated_at = $2
     WHERE id = 1`,
    [revision, actualizadoEn]
  );
  return actualizadoEn;
}

/**
 * Reemplaza de forma transaccional el estado relacional completo del tenant activo.
 * @param {import("pg").PoolClient} cliente Conexión PostgreSQL dentro de una transacción activa.
 * @param {Object} estado Estado validado de la aplicación.
 * @param {number} revision Nueva revisión optimista a registrar en `app_state_meta`.
 * @returns {Promise<Date>} Marca de tiempo de actualización persistida.
 * @throws {Error} Si falla alguna restricción relacional o de integridad.
 * @sideeffect Reemplaza el estado de dominio, actualizando los períodos existentes de forma incremental.
 */
export async function escribirEstadoInternal(cliente, estado, revision) {
  await cliente.query(
    `CREATE TEMP TABLE IF NOT EXISTS citas_estado_previo (
       id TEXT PRIMARY KEY,
       fecha DATE NOT NULL
     ) ON COMMIT DELETE ROWS`
  );
  await cliente.query("TRUNCATE TABLE pg_temp.citas_estado_previo");
  await cliente.query(
    `INSERT INTO pg_temp.citas_estado_previo (id, fecha)
     SELECT id, fecha FROM citas`
  );
  const eliminarTables = [
    "asignaciones_cobro", "cita_servicios", "paciente_servicios", "serie_cita_dias",
    "configuraciones_apartado", "deducciones_apartado",
    "entregas_apartado", "gastos_recurrentes_ocurrencias", "otros_gastos",
    "gastos_recurrentes", "cobros", "citas",
    "series_citas", "pacientes", "servicios", "categorias_gastos", "fuentes_ingresos", "apartados",
    "auditoria", "periodicidad_period_configurations", "periodicidades"
  ];
  for (const tabla of eliminarTables) await cliente.query(`DELETE FROM ${tabla}`);
  const periodosFinancieros = estado.periodosFinancieros || [];
  const idsPeriodos = periodosFinancieros.map((periodo) => periodo.id);
  if (idsPeriodos.length) {
    await cliente.query(
      "DELETE FROM periodos_financieros WHERE NOT (id = ANY($1::text[]))",
      [idsPeriodos]
    );
  } else {
    await cliente.query("DELETE FROM periodos_financieros");
  }

  const configuracion = estado.config || {};
  const actualizadoEn = new Date();
  await escribirPersonalizacionPeriodo(cliente, estado);
  for (const [clave, periodicidad] of Object.entries(configuracion.periodicidades || {})) {
    await cliente.query(
      `INSERT INTO periodicidades
         (module_key, nombre, opcion, estado, es_legal_mixta)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        clave, periodicidad.nombre || clave, periodicidad.opcion || "1m", periodicidad.estado || "activa",
        Boolean(periodicidad.esLegalMixta)
      ]
    );
    for (const [opcion, ajuste] of Object.entries(ajustesPeriodoPersistibles(periodicidad))) {
      await cliente.query(
        `INSERT INTO periodicidad_period_configurations
           (module_key, period_option, period_mode, period_interval, period_anchor_date, period_custom_start, period_custom_end)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          clave, opcion, ajuste.modoPeriodo || "calendario", ajuste.intervalo || 1,
          ajuste.fechaAncla || null, ajuste.customStart || null, ajuste.customEnd || null
        ]
      );
    }
  }

  const { categoryIdFor: categoriaIdentificadorFor, serviceIds: servicioIds } = await escribirCatalogs(cliente, estado);
  const citaIds = await escribirCitas(cliente, estado, servicioIds);
  for (const periodo of periodosFinancieros) {
    await cliente.query(
      `INSERT INTO periodos_financieros
         (id, opcion, etiqueta, fecha_inicio, fecha_fin, estado, cerrado_en)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         opcion = EXCLUDED.opcion,
         etiqueta = EXCLUDED.etiqueta,
         fecha_inicio = EXCLUDED.fecha_inicio,
         fecha_fin = EXCLUDED.fecha_fin,
         estado = EXCLUDED.estado,
         cerrado_en = EXCLUDED.cerrado_en`,
      [
        periodo.id,
        periodo.opcion,
        periodo.etiqueta,
        periodo.inicio,
        periodo.fin,
        periodo.estado,
        periodo.cerradoEn || null
      ]
    );
  }
  await escribirFuentesIngresos(cliente, estado);
  await escribirPagos(cliente, estado, citaIds);
  await escribirGastosRecurrentes(cliente, estado, categoriaIdentificadorFor);
  await escribirGastos(cliente, estado, categoriaIdentificadorFor);
  await escribirOcurrenciasGastosRecurrentes(cliente, estado);
  await escribirAhorros(cliente, estado);
  await escribirAudits(cliente, estado);

  await cliente.query(
    `UPDATE app_state_meta
     SET revision = $1, updated_at = $2, demo_data_version = $3, state_schema_version = $4
     WHERE id = 1`,
    [
      revision,
      actualizadoEn,
      Number(estado.meta?.demoDataVersion) || 6,
      Number(estado.meta?.schemaVersion) || ESTADO_ESQUEMA_VERSION
    ]
  );
  return actualizadoEn;
}
