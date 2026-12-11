import { obtenerHoyISO } from "./defaults.js";
import { escribirCitas } from "./write/appointments.js";
import { escribirAudits } from "./write/audit.js";
import { escribirCatalogs } from "./write/catalogs.js";
import { escribirGastos } from "./write/expenses.js";
import { escribirPagos } from "./write/payments.js";
import { escribirAhorros } from "./write/savings.js";

export async function escribirEstadoInternal(cliente, estado, revision) {
  const eliminarTables = [
    "asignaciones_cobro", "cita_servicios", "paciente_servicios", "serie_cita_dias",
    "historial_gastos_recurrentes", "configuraciones_apartado", "deducciones_apartado",
    "entregas_apartado", "otros_gastos", "gastos_recurrentes", "cobros", "citas",
    "series_citas", "pacientes", "servicios", "categorias_gastos", "apartados",
    "auditoria", "periodicidades"
  ];
  for (const tabla of eliminarTables) await cliente.query(`DELETE FROM ${tabla}`);

  const actualizadoEn = new Date();
  const configuracion = estado.config || {};
  const selector = configuracion.selectorGlobal || {};
  await cliente.query(
    `INSERT INTO application_settings
       (id, tipo_empresa, selector_opcion, selector_fecha_referencia)
     VALUES (1, $1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET
       tipo_empresa = EXCLUDED.tipo_empresa,
       selector_opcion = EXCLUDED.selector_opcion,
       selector_fecha_referencia = EXCLUDED.selector_fecha_referencia`,
    [
      configuracion.tipoEmpresa || "PN",
      selector.opcion || "1m",
      selector.fechaReferencia || estado.meta?.hoyISO || obtenerHoyISO()
    ]
  );
  for (const [clave, periodicidad] of Object.entries(configuracion.periodicidades || {})) {
    await cliente.query(
      `INSERT INTO periodicidades (module_key, nombre, opcion, estado, es_legal_mixta)
       VALUES ($1, $2, $3, $4, $5)`,
      [clave, periodicidad.nombre || clave, periodicidad.opcion || "1m", periodicidad.estado || "activa", Boolean(periodicidad.esLegalMixta)]
    );
  }

  const { categoryIdFor: categoriaIdentificadorFor, serviceIds: servicioIds } = await escribirCatalogs(cliente, estado);
  const citaIds = await escribirCitas(cliente, estado, servicioIds);
  await escribirPagos(cliente, estado, citaIds);
  await escribirGastos(cliente, estado, categoriaIdentificadorFor);
  await escribirAhorros(cliente, estado);
  await escribirAudits(cliente, estado);

  await cliente.query(
    `UPDATE app_state_meta
     SET revision = $1, updated_at = $2, demo_data_version = $3, state_schema_version = $4
     WHERE id = 1`,
    [revision, actualizadoEn, Number(estado.meta?.demoDataVersion) || 6, Number(estado.meta?.schemaVersion) || 6]
  );
  return actualizadoEn;
}
