import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGO_METHODS } from "../../frontend/src/config/constants.js";
import { crearAgendaControlador } from "../../frontend/src/controllers/agenda.js";
import { crearHistorialControlador } from "../../frontend/src/controllers/history.js";
import { crearResumenControlador } from "../../frontend/src/controllers/summary.js";
import { cargarTemplates, representarPlantilla } from "../../frontend/src/core/templates.js";
import { crearAgendaModelo } from "../../frontend/src/presenters/agenda.js";
import { crearMoneyModelo } from "../../frontend/src/presenters/money.js";
import { crearResumenModelo } from "../../frontend/src/presenters/summary.js";
import {
  periodoTieneIngresosOGastos,
  periodoTieneMovimientosFinancieros
} from "../../frontend/src/core/financial-periods.js";
import {
  construirLimpioEstado as construirEstadoFrontend,
  normalizarEstado
} from "../../frontend/src/core/migrations.js";
import { representarAgendaVista } from "../../frontend/src/views/agenda.js";
import { representarMoneyVista } from "../../frontend/src/views/money.js";
import { representarContextoPeriodo, representarNavegacionPeriodo } from "../../frontend/src/views/period-navigation.js";
import { representarResumenVista } from "../../frontend/src/views/summary.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../frontend");

globalThis.document = { baseURI: "http://localhost/" };
globalThis.fetch = async (url) => {
  const analizadoUrl = new URL(url);
  if (analizadoUrl.pathname === "/templates/modals/manifest.json") {
    const manifestRuta = path.join(ROOT, "templates/modals/manifest.json");
    try {
      const contenido = await fs.readFile(manifestRuta, "utf8");
      return { ok: true, status: 200, json: async () => JSON.parse(contenido) };
    } catch {
      return { ok: false, status: 404, json: async () => ({}) };
    }
  }
  const [, plantillaGrupo, plantillaRuta] = analizadoUrl.pathname.match(/^\/templates\/(views|modals|icons)\/(.+)$/) || [];
  const archivoRuta = path.join(ROOT, "templates", plantillaGrupo || "views", plantillaRuta || "");
  try {
    const contenido = await fs.readFile(archivoRuta, "utf8");
    return { ok: true, status: 200, text: async () => contenido };
  } catch {
    return { ok: false, status: 404, text: async () => "" };
  }
};

test.before(async () => {
  await cargarTemplates();
});

test("period views and forms identify the selected financial period", () => {
  const nav = representarNavegacionPeriodo({ label: "24 ene al 23 feb 2027" });
  const context = representarContextoPeriodo("24 ene al 23 feb 2027");

  assert.match(nav, /Período seleccionado/);
  assert.match(nav, /24 ene al 23 feb 2027/);
  assert.match(context, /Período de registro/);
  assert.match(context, /24 ene al 23 feb 2027/);
  assert.match(context, /No necesitas cerrar el anterior/);
  assert.doesNotMatch(context, /<template/);
  const escapedContext = representarContextoPeriodo("<img src=x>");
  assert.match(escapedContext, /&lt;img src=x&gt;/);
  assert.doesNotMatch(escapedContext, /<img src=x>/);
});

test("service form allows deleting the last service", () => {
  const editServicioFormulario = representarPlantilla("modal-service", {
    title: "Editar servicio",
    name: "Fisioterapia",
    price: 80000,
    surcharge: 0,
    duration: 60,
    place: "Domicilio",
    isEditing: true
  });
  const nuevoServicioFormulario = representarPlantilla("modal-service", {
    title: "Nuevo servicio",
    name: "",
    price: 110000,
    surcharge: 0,
    duration: 60,
    place: "Domicilio",
    isEditing: false,
    canDelete: false
  });

  assert.match(editServicioFormulario, /id="btnDelSrv">Eliminar servicio/);
  assert.doesNotMatch(editServicioFormulario, /id="btnDelSrv"[^>]*disabled/);
  assert.doesNotMatch(editServicioFormulario, /service-delete-help/);
  assert.doesNotMatch(nuevoServicioFormulario, /id="btnDelSrv"/);
});

test("agenda view escapes user-provided service names and identifiers", () => {
  const html = representarAgendaVista({
    tab: "servicios",
    counts: { citas: 0, personas: 0, servicios: 1 },
    services: [{ id: '" onfocus="alert(1)', nombre: "<img src=x>", duracionMin: 60, lugar: "Domicilio", valor: 80000 }],
    formatCOP: (valor) => `$${valor}`
  });

  assert.match(html, /&lt;img src=x&gt;/);
  assert.match(html, /&quot; onfocus=&quot;alert\(1\)/);
  assert.doesNotMatch(html, /<img src=x>/);
});

test("person list shows assigned services and their prices instead of a habitual rate", () => {
  const html = representarAgendaVista({
    tab: "personas",
    counts: { citas: 0, personas: 1, servicios: 1 },
    people: [
      {
        person: {
          id: "person-1",
          iniciales: "LP",
          nombre: "Laura Pérez",
          telefono: "300 000 0000",
          direccion: "Centro",
          activo: true
        },
        appointmentCount: 2,
        serviceSummary: "Terapia $80.000"
      }
    ],
    hasPeople: true
  });

  assert.match(html, /Servicios: Terapia \$80\.000/);
  assert.match(html, /Pacientes/);
  assert.match(html, /Eliminar paciente Laura Pérez/);
  assert.doesNotMatch(html, /Tarifa habitual/);
  assert.doesNotMatch(html, />Personas</);
});

test("empty appointment view explains what to do next", () => {
  const html = representarAgendaVista({
    tab: "citas",
    counts: { citas: 0, personas: 0, servicios: 0 },
    periodOptions: [],
    viewMode: "7d",
    range: { label: "30 nov al 6 dic 2026" },
    appointments: []
  });

  assert.match(html, /Tu agenda está despejada/);
  assert.match(html, /id="btnNewCitaAgenda"/);
  assert.match(html, /30 nov al 6 dic 2026/);
});

test("financial history renders closed periods with assigned movements", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador();
  history.render(container, {
    periodosFinancieros: [{
      id: "period_2026-01-01_2026-01-31",
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado",
      cerradoEn: "2026-02-01T00:00:00.000Z"
    }],
    cobros: [{
      id: "cob-1",
      periodoId: "period_2026-01-01_2026-01-31",
      fecha: "2027-03-05",
      monto: 250000,
      pagador: "Cliente",
      medio: "Efectivo",
      nota: ""
    }],
    otrosGastos: []
  });

  assert.match(container.innerHTML, /Historial de movimientos/);
  assert.match(container.innerHTML, /Resumen de períodos cerrados/);
  assert.match(container.innerHTML, /history-overview-grid/);
  assert.match(container.innerHTML, /history-export-button/);
  assert.doesNotMatch(container.innerHTML, /callout-info/);
  assert.match(container.innerHTML, /role="meter"/);
  assert.match(container.innerHTML, /history-chart-bar is-income/);
  assert.match(container.innerHTML, /history-chart-bar is-expense/);
  assert.match(container.innerHTML, /history-chart-bar is-balance/);
  assert.match(container.innerHTML, /data-history-print="period_2026-01-01_2026-01-31"/);
  assert.match(container.innerHTML, /data-history-export-xlsx="period_2026-01-01_2026-01-31"/);
  assert.match(container.innerHTML, /data-history-print="all"/);
  assert.match(container.innerHTML, /data-history-export-xlsx="all"/);
  assert.match(container.innerHTML, /<span>Guardar PDF<\/span>/);
  assert.match(container.innerHTML, /<span>Descargar Excel<\/span>/);
  assert.match(container.innerHTML, /<span>Eliminar historial<\/span>/);
  assert.match(container.innerHTML, /data-history-delete="period_2026-01-01_2026-01-31"/);
  assert.match(container.innerHTML, /data-history-delete-all/);
  assert.match(container.innerHTML, /Enero 2026/);
  assert.match(container.innerHTML, /Cliente · Efectivo/);
  assert.match(container.innerHTML, /5 mar 2027/);
});

test("financial history identifies manual incomes by concept and dynamic source", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador({ readOnly: true });
  history.render(container, {
    periodosFinancieros: [{
      id: "period_2026-01-01_2026-01-31",
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado"
    }],
    fuentesIngresos: [{
      id: "source_freelance",
      nombre: "Trabajo independiente"
    }],
    cobros: [{
      id: "manual_1",
      origen: "manual",
      fuenteIngresoId: "source_freelance",
      concepto: "Consultoría",
      periodoId: "period_2026-01-01_2026-01-31",
      fecha: "2026-01-15",
      monto: 45000
    }],
    otrosGastos: []
  });

  assert.match(container.innerHTML, /Ingreso manual/);
  assert.match(container.innerHTML, /Consultoría · Trabajo independiente/);
});

test("admin financial history reuses the period view without mutable controls", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador({ store: {}, readOnly: true });
  history.render(container, {
    periodosFinancieros: [{
      id: "period_2026-01-01_2026-01-31",
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado",
      cerradoEn: "2026-02-01T00:00:00.000Z"
    }],
    cobros: [{
      id: "cob-1",
      periodoId: "period_2026-01-01_2026-01-31",
      fecha: "2026-01-12",
      monto: 250000,
      pagador: "Cliente"
    }],
    otrosGastos: []
  });

  assert.match(container.innerHTML, /HISTORIAL DEL ESPACIO/);
  assert.match(container.innerHTML, /Comparación financiera/);
  assert.match(container.innerHTML, /Cliente/);
  assert.doesNotMatch(container.innerHTML, /data-history-(?:print|export-xlsx|delete)/);
  assert.doesNotMatch(container.innerHTML, /data-history-delete-all/);
});

test("financial history attributes automatic-rule contributions to their closed period", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador();
  const periodId = "period_2027-03-03_2027-04-02";
  history.render(container, {
    periodosFinancieros: [{
      id: periodId,
      opcion: "1m",
      etiqueta: "Personalizado · marzo–abril 2027",
      inicio: "2027-03-03",
      fin: "2027-04-02",
      estado: "cerrado",
      cerradoEn: "2027-04-03T00:00:00.000Z"
    }],
    cobros: [{
      id: "cob_test",
      periodoId: periodId,
      fecha: "2027-03-19",
      monto: 240000
    }],
    otrosGastos: [{
      id: "gasto_test",
      periodoId: periodId,
      fecha: "2027-03-10",
      fechaOcurrencia: "2027-03-10",
      fechaPago: "2027-03-10",
      estadoPago: "pagado",
      categoria: "Gastos operativos",
      valor: 90000
    }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      deducciones: [{
        id: "ded_test",
        inicio: "2027-03-03",
        fin: "2027-04-02",
        monto: 15000
      }],
      entregas: []
    }, {
      id: "apa_ahorro",
      nombre: "Ahorro para equipo de terapia",
      entregas: [{
        id: "ent_ahorro",
        fecha: "2027-04-02",
        monto: 27000,
        periodoId: periodId,
        nombreRegla: "Ahorro para equipo de terapia"
      }]
    }]
  });

  assert.match(container.innerHTML, /Aportes a reglas automáticas/);
  assert.match(container.innerHTML, /Aporte: Ahorro para equipo de terapia/);
  assert.match(container.innerHTML, /2 abr 2027 · Transferencia registrada a regla de ahorro/);
  assert.match(container.innerHTML, /Total aportado \$27\.000/);
  assert.match(container.innerHTML, /Saldo después del diezmo \$135\.000/);
  assert.match(container.innerHTML, /Disponible después del diezmo y ahorro aportado \$108\.000/);
  assert.match(container.innerHTML, /Fechas, reglas y montos individuales aparecen en el registro/);
  assert.match(container.innerHTML, /Ver 3 movimientos/);
});

test("financial history attributes tithe deliveries to their assigned closed period", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador();
  history.render(container, {
    periodosFinancieros: [{
      id: "period_first",
      opcion: "1m",
      etiqueta: "Primer período",
      inicio: "2025-01-01",
      fin: "2025-01-15",
      estado: "cerrado",
      cerradoEn: "2025-01-16T00:00:00.000Z"
    }, {
      id: "period_second",
      opcion: "1m",
      etiqueta: "Segundo período",
      inicio: "2025-01-10",
      fin: "2025-01-20",
      estado: "cerrado",
      cerradoEn: "2025-01-21T00:00:00.000Z"
    }],
    cobros: [],
    otrosGastos: [],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      deducciones: [],
      entregas: [
        { id: "tithe_first", fecha: "2025-01-12", monto: 10000, periodoId: "period_first" },
        { id: "tithe_second", fecha: "2025-01-12", monto: 20000, periodoId: "period_second" }
      ]
    }]
  });

  assert.match(container.innerHTML, /entregado: <strong class="num">\$10\.000<\/strong>/);
  assert.match(container.innerHTML, /entregado: <strong class="num">\$20\.000<\/strong>/);
  assert.match(container.innerHTML, /Entrega de diezmo/);
  assert.doesNotMatch(container.innerHTML, /entregado: <strong class="num">\$30\.000<\/strong>/);
});

test("financial history confirms and delegates selected-period deletion to the store", async () => {
  const periodId = "period_2026-01-01_2026-01-31";
  const secondPeriodId = "period_2026-02-01_2026-02-28";
  const listeners = new Map();
  const botonEliminar = {
    getAttribute: (name) => name === "data-history-delete" ? periodId : null,
    addEventListener: (event, listener) => listeners.set(event, listener),
    click: () => listeners.get("click")?.()
  };
  const botonEliminarTodos = {
    addEventListener: (event, listener) => listeners.set(`all-${event}`, listener),
    click: () => listeners.get("all-click")?.()
  };
  const container = {
    innerHTML: "",
    querySelector(selector) {
      return selector === "[data-history-delete-all]" ? botonEliminarTodos : null;
    },
    querySelectorAll(selector) {
      return selector === "[data-history-delete]" ? [botonEliminar] : [];
    }
  };
  const idsEliminados = [];
  const confirmaciones = [];
  const mensajes = [];
  const history = crearHistorialControlador({
    store: {
      deleteClosedPeriods: async (ids) => {
        idsEliminados.push(ids);
        return { deletedPeriodIds: ids, preservedAppointmentCount: 3 };
      }
    },
    confirm: async (opciones) => {
      confirmaciones.push(opciones);
      return true;
    },
    notify: (mensaje) => mensajes.push(mensaje)
  });

  history.render(container, {
    periodosFinancieros: [{
      id: periodId,
      opcion: "1m",
      etiqueta: "Enero 2026",
      inicio: "2026-01-01",
      fin: "2026-01-31",
      estado: "cerrado",
      cerradoEn: "2026-02-01T00:00:00.000Z"
    }, {
      id: secondPeriodId,
      opcion: "1m",
      etiqueta: "Febrero 2026",
      inicio: "2026-02-01",
      fin: "2026-02-28",
      estado: "cerrado",
      cerradoEn: "2026-03-01T00:00:00.000Z"
    }],
    cobros: [{ id: "cob-1", periodoId: periodId, fecha: "2026-01-05", monto: 1000 }],
    otrosGastos: [{ id: "gasto-1", periodoId: periodId, fecha: "2026-01-06", valor: 100 }],
    citas: [
      { id: "cit-pendiente", fecha: "2026-01-10", estado: "programada" },
      { id: "cit-realizada", fecha: "2026-01-11", estado: "realizada" },
      { id: "cit-febrero", fecha: "2026-02-11", estado: "confirmada" },
      { id: "cit-cancelada", fecha: "2026-01-12", estado: "cancelada" }
    ]
  });

  await botonEliminar.click();
  assert.deepEqual(idsEliminados, [[periodId]]);
  assert.match(confirmaciones[0].message, /1 período\(s\), 1 cobro\(s\) y 1 gasto\(s\)/);
  assert.match(confirmaciones[0].message, /Las 3 cita\(s\) de Agenda e historial se conservarán/);
  assert.match(confirmaciones[0].message, /incluso si están pendientes/);
  assert.equal(confirmaciones[0].danger, true);
  assert.match(mensajes[0], /movimientos financieros fueron eliminados/);
  assert.match(mensajes[0], /se conservaron 3 cita\(s\) de Agenda/);

  await botonEliminarTodos.click();
  assert.deepEqual(idsEliminados[1], [secondPeriodId, periodId]);
  assert.equal(confirmaciones[1].title, "Eliminar todo el historial cerrado");
});

test("financial history resolves an expense type from its category", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador();
  const periodId = "period_2026-12-11_2026-12-11";
  history.render(container, {
    periodosFinancieros: [{
      id: periodId,
      opcion: "1d",
      etiqueta: "11 dic 2026",
      inicio: "2026-12-11",
      fin: "2026-12-11",
      estado: "cerrado",
      cerradoEn: "2026-12-11T05:03:14.000Z"
    }],
    categoriasGastos: [{
      id: "cat_insumos",
      nombre: "Insumos de consulta",
      frecuencia: "Ocasional",
      tipo: "Trabajo"
    }],
    otrosGastos: [{
      id: "expense-1",
      periodoId: periodId,
      categoria: "Insumos de consulta",
      fecha: "2026-12-11",
      fechaPago: "2026-12-11",
      estadoPago: "pagado",
      valor: 45000,
      nota: "Compra de guantes y material de atención"
    }]
  });

  assert.match(container.innerHTML, /Trabajo · Pagado · Compra de guantes y material de atención/);
});

test("financial history breaks out refunds and movements dated after the close", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador();
  const periodId = "period_2026-12-10_2027-01-10";
  history.render(container, {
    periodosFinancieros: [{
      id: periodId,
      opcion: "1m",
      etiqueta: "Período de prueba",
      inicio: "2026-12-10",
      fin: "2027-01-10",
      estado: "cerrado",
      cerradoEn: "2026-12-11T03:47:24.717Z"
    }],
    cobros: [
      { id: "cob-1", periodoId: periodId, fecha: "2026-12-10", monto: 60000, pagador: "Cliente" },
      { id: "cob-2", periodoId: periodId, fecha: "2026-12-10", monto: -10000, esDevolucion: true },
      { id: "cob-3", periodoId: periodId, fecha: "2027-01-04", monto: 20000 }
    ],
    otrosGastos: [
      { id: "gasto-1", periodoId: periodId, fecha: "2026-12-10", fechaPago: "2026-12-10", valor: 143000 },
      { id: "gasto-2", periodoId: periodId, fecha: "2027-01-10", fechaPago: "2027-01-10", valor: 1000 }
    ]
  });

  assert.match(container.innerHTML, /Brutos \$80\.000 · devoluciones \$10\.000/);
  assert.match(container.innerHTML, /2 movimientos tienen fecha posterior al cierre/);
  assert.match(container.innerHTML, /Ingresos netos: <strong class="num">\$20\.000/);
  assert.match(container.innerHTML, /gastos pagados: <strong class="num">\$1\.000/);
  assert.match(container.innerHTML, /saldo: <strong class="num">\$19\.000/);
  assert.match(container.innerHTML, /Saldo antes de apartados/);
});

test("financial history shows tithe owed, deliveries, and the balance after tithe", () => {
  const container = { innerHTML: "" };
  const history = crearHistorialControlador();
  const periodId = "period_2027-02-02_2027-03-02";
  const state = {
    periodosFinancieros: [{
      id: periodId,
      opcion: "1m",
      etiqueta: "Demo",
      inicio: "2027-02-02",
      fin: "2027-03-02",
      estado: "cerrado",
      cerradoEn: "2027-03-03T03:00:00.000Z"
    }],
    cobros: [{
      id: "income-1",
      periodoId: periodId,
      fecha: "2027-02-10",
      monto: 2500000
    }],
    otrosGastos: [{
      id: "expense-1",
      periodoId: periodId,
      fecha: "2027-02-10",
      fechaPago: "2027-02-10",
      estadoPago: "pagado",
      valor: 1075000
    }],
    apartados: [{
      id: "apa_diezmo",
      nombre: "Diezmo",
      deducciones: [{
        id: "tithe-1",
        inicio: "2027-02-02",
        fin: "2027-03-02",
        monto: 142500
      }],
      entregas: []
    }]
  };
  history.render(container, state);

  assert.match(container.innerHTML, /Diezmo registrado: <strong class="num">\$142\.500/);
  assert.match(container.innerHTML, /pendiente de entregar: <strong class="num">\$142\.500/);
  assert.match(container.innerHTML, /saldo después del diezmo: <strong class="num">\$1\.282\.500/i);
  assert.match(container.innerHTML, /Diezmo pendiente de entregar<\/span>\s*<strong class="num val-rose">\$142\.500/);
  assert.match(container.innerHTML, /Saldo después del diezmo/);
  assert.match(container.innerHTML, /Diezmo pendiente de entregar/);
  assert.match(container.innerHTML, /Deducciones registradas menos entregas/);
  assert.match(container.innerHTML, /history-chart-label">Diezmo registrado/);
  assert.match(container.innerHTML, /history-chart-label">Saldo después del diezmo/);

  state.apartados[0].entregas = [{
    id: "delivery-1",
    fecha: "2027-02-28",
    monto: 42500
  }];
  history.render(container, state);

  assert.match(container.innerHTML, /entregado: <strong class="num">\$42\.500/);
  assert.match(container.innerHTML, /pendiente de entregar: <strong class="num">\$100\.000/);
  assert.match(container.innerHTML, /Diezmo pendiente de entregar<\/span>\s*<strong class="num val-rose">\$100\.000/);
});

test("person forms assign multiple catalog services and escape user input against XSS", () => {
  const html = representarPlantilla("modal-person", {
    title: "Editar paciente",
    name: 'Laura "XSS" <script>',
    initials: "LP",
    hasServices: true,
    services: [
      {
        id: "service-home",
        checked: true,
        name: "Fisioterapia a domicilio",
        priceFormatted: "$80.000",
        duration: 60
      }
    ],
    phone: "",
    payer: "",
    address: "",
    note: "",
    isEdit: true,
    isActive: true,
    submitLabel: "Guardar cambios"
  });

  assert.match(html, /Servicios que recibe/);
  assert.match(html, /Paciente activo/);
  assert.match(html, /Al eliminar al paciente, también se eliminarán sus citas asociadas/);
  assert.match(html, /aria-describedby="patient-delete-help"/);
  assert.match(html, /data-person-service="service-home"/);
  assert.match(html, /\$80\.000/);
  assert.match(html, /Laura &quot;XSS&quot; &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /Tarifa habitual|npTar/);
});

test("appointment form configures repeated appointment status, payments, services, and payment methods", () => {
  const html = representarPlantilla("modal-appointment", {
    title: "Nueva cita",
    patients: [{ id: "person-1", name: "Laura", selected: true }],
    hasServices: true,
    services: [
      { id: "service-0", checked: true, name: "Terapia", priceFormatted: "$50.000", duration: 30 },
      { id: "service-1", checked: false, name: "Masaje", priceFormatted: "$50.000", duration: 30 }
    ],
    defaultDate: "2026-12-05",
    defaultRecurrenceEnd: "2027-01-02",
    weekdays: [{ value: 1, label: "Lun", selected: true }],
    maxSeriesAppointments: 365,
    defaultStart: "10:00",
    defaultValue: 100000,
    valueHelp: "",
    isEdit: false,
    statuses: [],
    maxDays: 365,
    paymentDateDefault: "2026-12-05",
    methods: PAGO_METHODS.map((nombre, idx) => ({ name: nombre, selected: idx === 0 })),
    defaultPaymentAmount: 100000,
    defaultPlace: "Domicilio",
    defaultNote: "",
    submitLabel: "Agendar cita"
  });

  assert.equal((html.match(/data-cit-service=/g) || []).length, 2);
  assert.match(html, /citDurationSummary/);
  assert.match(html, /Repetir esta cita/);
  assert.match(html, /Días de la semana/);
  assert.match(html, /Así quedaría tu agenda/);
  assert.match(html, /id="citRecStatusScope"/);
  assert.doesNotMatch(html, /Propiedades compartidas/);
  assert.match(html, /Solo las citas que elija/);
  assert.match(html, /id="citRecPaymentScope"/);
  assert.match(html, /Ninguna cita/);
  assert.match(html, /Medio de pago/);
  assert.match(html, /Valor recibido \(COP\)/);
  assert.doesNotMatch(html, /Tipo de pago/);
  assert.match(html, /id="citPagoChips" role="group" aria-label="Estado del pago"/);
  assert.match(html, /data-cit-pago="pendiente" aria-pressed="true"/);
  assert.match(html, /data-cit-pago="cobrada" aria-pressed="false"/);
  assert.match(html, /data-cit-medio="Nequi" aria-pressed="true"/);
  const recurrenceDatesHtml = representarPlantilla("modal-appointment-repeat-date-options", {
    dates: [{ date: "2026-12-07", label: "7 dic", checked: true }]
  });
  assert.match(recurrenceDatesHtml, /data-cit-repeat-date="2026-12-07"/);
  assert.match(recurrenceDatesHtml, />7 dic<\/span>/);
  const seriesEditHtml = representarPlantilla("modal-appointment", {
    title: "Editar cita",
    isEdit: true,
    hasSeries: true,
    seriesAppointmentCount: 3,
    patients: [],
    hasPatients: false,
    hasServices: false,
    services: [],
    statuses: [],
    methods: [],
    submitLabel: "Guardar cambios"
  });
  assert.match(seriesEditHtml, /Solo esta cita/);
  assert.match(seriesEditHtml, /Esta y las siguientes/);
  assert.match(seriesEditHtml, /Todas las citas de la serie/);
  for (const metodo of PAGO_METHODS) {
    assert.match(html, new RegExp(`data-cit-medio="${metodo}"`));
  }
  assert.doesNotMatch(html, /id="citSrv"/);
});

test("money presenter shows ordinary expense entries without the removed transport feature", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    citas: [],
    cobros: [],
    otrosGastos: [{ id: "expense-1", fecha: "2026-12-04", categoria: "Alimentación", valor: 10000 }],
    categoriasGastos: [{ id: "food", nombre: "Alimentación", frecuencia: "Ocasional" }],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "gastos",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      totalGastos: 10000,
      totalGastosTrabajo: 0,
      totalGastosPersonales: 10000,
      totalGastosSinClasificar: 0,
      gastosPorFrecuencia: { Ocasional: 10000 },
      gastosPorCategoria: { Alimentación: 10000 },
      gastosPorCategoriaYFrecuencia: { Ocasional: { Alimentación: 10000 } },
      gastosPorTipoYFrecuencia: { Ocasional: { Trabajo: 0, Personal: 10000, "Sin clasificar": 0 } }
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Total pagado en el período/);
  assert.match(html, /\$10\.000/);
  assert.match(html, /role="group" aria-label="Filtrar gastos según cada cuánto se repiten"/);
  assert.match(html, /aria-pressed="true"[^>]*data-otro-gasto-frecuencia="Todos"/);
  assert.doesNotMatch(html, /Viajes|Transporte/);
  assert.match(html, /Alimentación/);
});

test("money view separates real expenses from a frequency-filtered pending forecast", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    citas: [],
    cobros: [],
    otrosGastos: [
      {
        id: "paid-daily",
        frecuencia: "Diario",
        categoria: "Alimentación",
        fecha: "2026-12-04",
        fechaOcurrencia: "2026-12-04",
        fechaPago: "2026-12-04",
        estadoPago: "pagado",
        valor: 10000
      },
      {
        id: "pending-daily",
        frecuencia: "Diario",
        categoria: "Alimentación",
        fecha: "2026-12-20",
        fechaOcurrencia: "2026-12-20",
        estadoPago: "pendiente",
        valor: 232500
      },
      {
        id: "pending-monthly",
        frecuencia: "Mensual",
        categoria: "Internet",
        fecha: "2026-12-10",
        fechaOcurrencia: "2026-12-10",
        estadoPago: "pendiente",
        valor: 20000
      }
    ],
    categoriasGastos: [
      { id: "food", nombre: "Alimentación", frecuencia: "Diario", tipo: "Personal" },
      { id: "internet", nombre: "Internet", frecuencia: "Mensual", tipo: "Trabajo" }
    ],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "gastos",
    periodSource: "global",
    expenseFrequency: "Diario",
    serverMetrics: {
      totalGastos: 10000,
      totalGastosPendientes: 252500,
      totalGastosTrabajo: 0,
      totalGastosPersonales: 10000,
      totalGastosSinClasificar: 0,
      gastosPorFrecuencia: { Diario: 10000 },
      gastosPorCategoria: { Alimentación: 10000 },
      gastosPorCategoriaYFrecuencia: { Diario: { Alimentación: 10000 } },
      gastosPorTipoYFrecuencia: {
        Diario: { Trabajo: 0, Personal: 10000, "Sin clasificar": 0 }
      }
    }
  });
  const html = representarMoneyVista(modelo);

  assert.equal(modelo.total, 10000);
  assert.equal(modelo.pendingExpenses, "$232.500");
  assert.equal(modelo.projectedExpenseTotal, "$242.500");
  assert.match(html, /Subtotal del período · Diario/);
  assert.match(html, /Pendiente de pago/);
  assert.match(html, /Total previsto \(real \+ pendiente\)/);
  assert.match(html, /\$242\.500/);
  assert.doesNotMatch(html, /\$262\.500/);
  assert.match(html, /ni marca esos gastos como pagados/);
  assert.match(html, /data-mark-otro-gasto-paid="pending-daily"[^>]*>Marcar pagado/);
  assert.doesNotMatch(html, /data-mark-otro-gasto-paid="pending-monthly"/);
  assert.match(html, /badge badge-green">Pagado/);
});

test("expense actions explain when no category exists or the selected period is closed", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-05");
  const renderExpenses = () => representarMoneyVista(crearMoneyModelo(estado, {
    tab: "gastos",
    periodSource: "global",
    expenseFrequency: "Todos"
  }));

  let html = renderExpenses();
  assert.match(html, /id="btnAddOtroGasto" disabled/);
  assert.match(html, /Primero crea una categoría en «Categorías»/);

  estado.categoriasGastos.push({
    id: "food",
    nombre: "Alimentación",
    frecuencia: "Diario",
    tipo: "Personal"
  });
  html = renderExpenses();
  assert.match(html, /id="btnAddOtroGasto" >\+ Registrar gasto/);

  const modelo = crearMoneyModelo(estado, {
    tab: "gastos",
    periodSource: "global",
    expenseFrequency: "Todos"
  });
  estado.periodosFinancieros.push({
    id: modelo.periodContext.id,
    estado: "cerrado"
  });
  html = renderExpenses();
  assert.match(html, /id="btnAddOtroGasto" disabled/);
  assert.match(html, /El período está cerrado\. Selecciona un período abierto/);
});

test("money projections let users choose training history and disclose model confidence", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-05");
  estado.periodosFinancieros = [
    { id: "p1", inicio: "2026-10-01", fin: "2026-10-31", estado: "cerrado" },
    { id: "p2", inicio: "2026-11-01", fin: "2026-11-30", estado: "cerrado" },
    { id: "p3", inicio: "2026-12-01", fin: "2026-12-31", estado: "cerrado" },
    { id: "p4", inicio: "2026-12-05", fin: "2026-12-05", opcion: "1d", estado: "cerrado" },
    { id: "p5", inicio: "2027-01-01", fin: "2027-01-31", opcion: "1m", estado: "cerrado" }
  ];
  const modelo = crearMoneyModelo(estado, {
    tab: "proyecciones",
    periodSource: "global",
    expenseFrequency: "Todos",
    projectionPeriodCount: 2,
    projectionHorizon: 1,
    projectionData: {
      model: "tendencia_financiera_robusta_v2",
      modelDescription: "Tendencia robusta amortiguada",
      confidenceExplanation: "Validación histórica orientativa.",
      availablePeriodCount: 3,
      trainingPeriodCount: 2,
      horizon: 1,
      targetPeriodDays: 30,
      confidence: "Baja",
      attendance: { attendanceRate: 0.8, collectionRate: 0.9, sampleSize: 10 },
      historical: [{
        id: "period-1",
        start: "2026-10-01",
        end: "2026-10-30",
        days: 30,
        income: 100000,
        expenses: 40000,
        balance: 60000
      }],
      forecasts: [{
        offset: 1,
        label: "Período +1",
        ingresos: 120000,
        gastos: 50000,
        balance: 70000,
        escenarios: {
          prudente: {
            grossIncome: 100000,
            refunds: 0,
            income: 100000,
            expenses: 60000,
            operatingBalance: 40000,
            tithe: 4000,
            savings: 5000,
            disposableBalance: 31000,
            expensesByCategory: []
          },
          base: {
            grossIncome: 125000,
            refunds: 5000,
            income: 120000,
            expenses: 50000,
            operatingBalance: 70000,
            tithe: 7000,
            savings: 6300,
            disposableBalance: 56700,
            savingsAllocations: [{
              name: "Reserva",
              destination: "Cuenta",
              frequency: "Mensual",
              amount: 6300
            }],
            expensesByCategory: [{
              category: "<script>",
              amount: 50000,
              type: "Trabajo",
              frequency: "Ocasional"
            }]
          },
          favorable: {
            grossIncome: 140000,
            refunds: 0,
            income: 140000,
            expenses: 40000,
            operatingBalance: 100000,
            tithe: 10000,
            savings: 9000,
            disposableBalance: 81000,
            expensesByCategory: []
          }
        },
        compromisos: {
          recurrentes: [{ name: "Renta", date: "2026-12-10", amount: 20000 }],
          pendientes: [],
          citas: [{
            id: "appointment-1",
            date: "2026-12-15",
            start: "09:30",
            personName: "Ana Pérez",
            serviceSummary: "Terapia",
            status: "confirmada",
            expectedCollection: 50000,
            outstanding: 60000
          }]
        },
        pipelineCitas: { count: 1, expectedCollection: 60000 },
        ranges: {
          ingresos: { minimo: 100000, maximo: 140000 },
          gastos: { minimo: 40000, maximo: 60000 },
          balance: { minimo: 40000, maximo: 100000 }
        }
      }],
      recommendations: [{
        type: "info",
        title: "Referencia inicial",
        detail: "La muestra es pequeña."
      }]
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /data-din-tab="proyecciones"/);
  assert.match(html, /id="moneyProjectionPeriods" type="range" min="1" max="3" value="2"/);
  assert.match(html, /Confianza de la estimación: Baja/);
  assert.match(html, /Estimación basada en tus datos/);
  assert.match(html, /Estima resultados futuros con períodos cerrados, movimientos, devoluciones, citas, gastos programados y las reglas financieras que configuraste/);
  assert.match(html, /Tómalas como referencia, no como una garantía/);
  assert.match(html, /\$120\.000/);
  assert.match(html, /La muestra es pequeña/);
  assert.match(html, /Ingresos menos gastos en cada período/);
  assert.match(html, /Resultado después del diezmo y los ahorros/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Ingresos menos gastos por período: datos anteriores y tres posibilidades futuras/);
  assert.match(html, /podrían sumar hasta .* en cobros/);
  assert.match(html, /Renta/);
  assert.match(html, /Reserva.*Cuenta/);
  assert.match(html, /Asistencia observada: 80%; citas con cobro registrado: 90%/);
  assert.match(html, /Citas futuras \(se muestran por separado\)/);
  assert.match(html, /Ana Pérez · Terapia/);
  assert.match(html, /Valor por cobrar · saldo pendiente \$60\.000/);
  assert.match(html, /Tu información no se envía a otros servicios/);
  assert.match(html, /class="money-period-controls period-controls-panel projection-period-controls"/);
  assert.equal([...html.matchAll(/data-close-financial-period/g)].length, 0);
});

test("projection training count follows the active anchored cadence and date", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-05");
  Object.assign(estado.config.selectorGlobal, {
    opcion: "1m",
    modoPeriodo: "anclado",
    intervalo: 1,
    fechaAncla: "2026-01-15",
    fechaReferencia: "2026-03-20"
  });
  estado.periodosFinancieros = [
    { id: "p1", inicio: "2026-01-15", fin: "2026-02-14", opcion: "1m", estado: "cerrado" },
    { id: "p2", inicio: "2026-02-15", fin: "2026-03-14", opcion: "1m", estado: "cerrado" },
    { id: "p3", inicio: "2026-03-01", fin: "2026-03-31", opcion: "1m", estado: "cerrado" }
  ];

  const modelo = crearMoneyModelo(estado, {
    tab: "proyecciones",
    periodSource: "global",
    expenseFrequency: "Todos"
  });

  assert.equal(modelo.closedPeriodCount, 2);
  assert.equal(modelo.projectionReference.start, "2026-03-15");
  assert.equal(modelo.projectionReference.end, "2026-04-14");
});

test("the financial period close control appears only in Money analysis", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-05");

  for (const tab of ["ingresos", "gastos", "apartados", "resumen", "proyecciones"]) {
    const html = representarMoneyVista(crearMoneyModelo(estado, {
      tab,
      periodSource: "global",
      expenseFrequency: "Todos"
    }));
    assert.equal(
      [...html.matchAll(/data-close-financial-period/g)].length,
      tab === "resumen" ? 1 : 0,
      `The close control should only appear in Money analysis (got ${tab})`
    );
    if (tab === "resumen") {
      assert.match(html, /Guardar y cerrar período/);
      assert.match(html, /period-close-range/);
    }
    assert.doesNotMatch(html, /data-period-jump-date/);
  }
});

test("closing a period requires income or expense and cannot be reactivated while empty", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-05");
  Object.assign(estado.config.selectorGlobal, {
    opcion: "1d",
    modoPeriodo: "calendario",
    fechaReferencia: "2026-12-05"
  });
  const crearHtml = () => representarMoneyVista(crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos"
  }));

  const htmlVacio = crearHtml();
  assert.match(htmlVacio, /data-close-financial-period disabled/);
  assert.match(htmlVacio, /Sin ingresos ni gastos: registra al menos uno para cerrar/);

  estado.config.periodCustomizationLock = "period_2026-12-05_2026-12-05";
  const htmlBloqueadoVacio = crearHtml();
  assert.match(htmlBloqueadoVacio, /data-close-financial-period disabled/);
  assert.doesNotMatch(htmlBloqueadoVacio, /Reactivar personalización/);
  assert.doesNotMatch(htmlBloqueadoVacio, /data-release-empty-period-lock/);

  estado.apartados[0].entregas.push({
    id: "aporte-periodo",
    fecha: "2026-12-05",
    monto: 10000
  });
  assert.equal(periodoTieneMovimientosFinancieros(estado, {
    id: "period_2026-12-01_2026-12-31",
    inicio: "2026-12-01",
    fin: "2026-12-31"
  }), true);
  assert.equal(periodoTieneIngresosOGastos(estado, {
    id: "period_2026-12-05_2026-12-05",
    inicio: "2026-12-05",
    fin: "2026-12-05"
  }), false);
  assert.match(crearHtml(), /data-close-financial-period disabled/);

  estado.cobros.push({
    id: "cobro-periodo",
    fecha: "2026-12-05",
    monto: 10000,
    medio: "Efectivo",
    pagador: "Cliente",
    nota: "",
    esDevolucion: false
  });
  assert.doesNotMatch(crearHtml(), /data-close-financial-period disabled/);
});

test("a period ending after today cannot be closed even when it has income", () => {
  const { state: estado } = normalizarEstado({}, "2026-12-05");
  estado.cobros.push({
    id: "cobro-futuro",
    fecha: "2026-12-05",
    monto: 10000,
    medio: "Efectivo",
    pagador: "Cliente",
    nota: "",
    esDevolucion: false
  });
  const html = representarMoneyVista(crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos"
  }));

  assert.match(html, /data-close-financial-period disabled/);
  assert.match(html, /Podrás cerrarlo cuando finalice/);
  assert.doesNotMatch(html, /Sin ingresos ni gastos/);
});

test("financial period movement detection uses payment, expense, and savings delivery dates", () => {
  const periodo = {
    id: "period_2026-12-01_2026-12-31",
    inicio: "2026-12-01",
    fin: "2026-12-31"
  };
  const estado = { cobros: [], otrosGastos: [], apartados: [] };
  assert.equal(periodoTieneMovimientosFinancieros(estado, periodo), false);

  estado.otrosGastos.push({
    id: "gasto-pendiente",
    estadoPago: "pendiente",
    fechaOcurrencia: "2026-12-31",
    fechaPago: null
  });
  assert.equal(periodoTieneMovimientosFinancieros(estado, periodo), true);
  assert.equal(periodoTieneIngresosOGastos(estado, periodo), true);

  estado.otrosGastos = [];
  estado.apartados.push({
    entregas: [{ id: "aporte-asignado", fecha: "2027-01-15", periodoId: periodo.id }]
  });
  assert.equal(periodoTieneMovimientosFinancieros(estado, periodo), true);
});

test("apartments view highlights the estimated free balance and rule progress", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    citas: [],
    cobros: [{ id: "payment-1", fecha: "2026-12-05", monto: 100000, medio: "Efectivo" }],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        tipo: "porcentaje",
        valor: 10,
        entregas: [{ id: "delivery-1", fecha: "2026-12-05", monto: 10000 }]
      },
      {
        id: "apartado-ahorro",
        nombre: "Ahorro",
        tipo: "porcentaje",
        valor: 20,
        base: "d",
        destino: "Cuenta",
        entregas: [{ id: "delivery-2", fecha: "2026-12-05", monto: 5000 }]
      }
    ]
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "apartados",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 100000,
      totalGastos: 0,
      gananciaAntesDiezmo: 100000,
      diezmoReglaConfigurada: true,
      diezmoTipo: "porcentaje",
      diezmoPorcentaje: 10,
      diezmoBaseMonto: 100000,
      diezmoMonto: 10000,
      diezmoProvisional: 2000,
      saldoDisponible: 90000,
      saldoEstimado: 88000,
      saldoTrasApartados: 60400,
      apartadosDetalle: [
        { id: "apa_diezmo", nombre: "Diezmo", tipo: "porcentaje", valor: 10, base: "c", destino: "Diezmo", baseMonto: 100000, debia: 10000, entregado: 10000, falta: 0 },
        { id: "apartado-ahorro", nombre: "Ahorro", tipo: "porcentaje", valor: 20, base: "d", destino: "Cuenta", baseMonto: 88000, debia: 17600, entregado: 5000, falta: 12600 }
      ],
      apartadosTotal: 27600,
      apartadosPendientes: 12600
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Saldo libre estimado/);
  assert.match(html, /Después de aplicar gastos y reglas en este período/);
  assert.match(html, /Programado<\/span><strong class="num">\$27\.600/);
  assert.match(html, /Por separar<\/span><strong class="num">\$12\.600/);
  assert.match(html, /A separar<\/span><strong class="num val-indigo rule-card-due">\$17\.600/);
  assert.match(html, /sobre la ganancia después de gastos y diezmo \(\$88\.000\)/);
  assert.match(html, /Diezmo estimado \(se confirma al cerrar\)/);
  assert.match(html, /Ganancia estimada después del diezmo/);
  assert.match(html, /Los aportes registrados abajo representan dinero efectivamente separado o entregado/);
  assert.match(html, /28% separado/);
});

test("savings rule form offers a base after tithe and reserves base selection for savings", () => {
  const ahorrosFormulario = representarPlantilla("modal-apartado", {
    title: "Crear apartado",
    name: "",
    value: 10,
    destination: "Ahorro",
    isNew: true,
    isTithe: false,
    canDelete: false,
    submitLabel: "Crear apartado"
  });
  const diezmoFormulario = representarPlantilla("modal-apartado", {
    title: "Editar diezmo",
    name: "Diezmo",
    value: 10,
    destination: "Diezmo",
    tithePeriod: "Semanal · 14 dic–20 dic 2026",
    isNew: false,
    isTithe: true,
    canDelete: false,
    submitLabel: "Guardar cambios"
  });

  assert.match(ahorrosFormulario, /option value="d">Ganancia después de gastos y diezmo/);
  assert.match(ahorrosFormulario, /option value="c">Ganancia después de gastos \(antes del diezmo\)/);
  assert.doesNotMatch(diezmoFormulario, /id="apBase"/);
  assert.match(diezmoFormulario, /Período al que se aplica/);
  assert.match(diezmoFormulario, /Semanal · 14 dic–20 dic 2026/);
  assert.doesNotMatch(diezmoFormulario, /apTitheStart|apTitheFirst|apFrecuencia|apDestino/);
  assert.match(ahorrosFormulario, /id="apDestino"/);
  assert.match(diezmoFormulario, /id="btnDelAp" disabled/);
  assert.match(diezmoFormulario, /cambia su estado a “Finalizada”/);

  const personalizadoAhorrosFormulario = representarPlantilla("modal-apartado", {
    title: "Editar apartado",
    name: "Ahorro",
    value: 10,
    destination: "Cuenta",
    isNew: false,
    isTithe: false,
    canDelete: true,
    submitLabel: "Guardar cambios"
  });
  assert.match(personalizadoAhorrosFormulario, /id="btnDelAp">Eliminar apartado/);

  const vinculadoIngresoFormulario = representarPlantilla("modal-income", {
    title: "Cobro de cita",
    isEdit: true,
    canRefund: false,
    canDelete: false,
    deleteDisabledReason: "No puedes borrar este cobro mientras tenga devoluciones asociadas.",
    deleteLabel: "Eliminar cobro"
  });
  assert.match(vinculadoIngresoFormulario, /id="btnDelCobro" disabled/);
  assert.match(vinculadoIngresoFormulario, /devoluciones asociadas/);
});

test("summary view escapes dynamic labels and renders period navigation", () => {
  const html = representarResumenVista({
    periodOptions: [{ id: "1m", label: "Mensual" }],
    config: { opcion: "1m", fechaReferencia: "2026-12-05" },
    range: { label: "<script>periodo</script>", start: "2026-12-01" },
    selectedOption: { id: "1m", label: "Mensual" },
    metrics: {
      ingresos: 100000,
      totalInsumosFisioterapia: 0,
      gananciaAntesDiezmo: 100000,
      diezmoReglaConfigurada: false,
      diezmoTipo: "",
      diezmoPorcentaje: 0,
      diezmoBaseMonto: 0,
      diezmoMonto: 0,
      totalGastos: 0,
      cobrosCount: 0,
      citasCount: 0,
      citasRealizadasCount: 0,
      saldoDisponible: 100000,
      citasPendientesCobro: [],
      pendienteCobro: 0
    },
    formatCOP: (valor) => `$${valor}`
  });

  assert.match(html, /&lt;script&gt;periodo&lt;\/script&gt;/);
  assert.match(html, /data-period-step="prev"/);
  assert.doesNotMatch(html, /data-period-jump-date|Ir a fecha/);
  assert.match(html, /Ingresos recibidos/);
  assert.match(html, /Gastos pagados del período/);
  assert.match(html, /Período: Mensual/);
  assert.match(html, /Ganancia antes del diezmo/);
  assert.match(html, /Gastos pagados/);
  assert.match(html, /Citas realizadas/);
  assert.match(html, /<details class="hero-breakdown"/);
  assert.match(html, /<summary class="hero-breakdown-toggle">/);
  assert.doesNotMatch(html, /<details class="hero-breakdown"[^>]*open/);
  assert.doesNotMatch(html, /btnGoResumen|Ver análisis completo/);
  assert.doesNotMatch(html, /<script>periodo<\/script>/);
});

test("summary view subtracts provisional tithe from the estimated net balance", () => {
  const html = representarResumenVista({
    periodOptions: [{ id: "1m", label: "Mensual" }],
    config: { opcion: "1m" },
    range: { label: "1 al 31 dic 2026" },
    selectedOption: { id: "1m", label: "Mensual" },
    metrics: {
      ingresos: 3840000,
      totalGastos: 1220000,
      gananciaAntesDiezmo: 2620000,
      diezmoReglaConfigurada: true,
      diezmoTipo: "porcentaje",
      diezmoPorcentaje: 10,
      diezmoBaseMonto: 2620000,
      diezmoMonto: 0,
      diezmoProvisional: 262000,
      diezmoProvisionalBaseMonto: 2620000,
      diezmoProvisionalInicio: "2026-12-01",
      diezmoProvisionalFin: "2026-12-31",
      diezmoFrecuencia: "Mensual",
      saldoDisponible: 2620000,
      saldoEstimado: 2358000,
      cobrosCount: 48,
      citasCount: 48,
      citasRealizadasCount: 48,
      citasPendientesCobro: [],
      pendienteCobro: 0
    },
    formatCOP: (valor) => `$${valor.toLocaleString("es-CO")}`
  });

  assert.match(html, /Ganancia estimada después del diezmo/);
  assert.match(html, /Diezmo estimado \(se confirma al cerrar\)/);
  assert.match(html, /10% de \$2\.620\.000/);
  assert.match(html, /1 dic 2026–31 dic 2026/);
  assert.match(html, /− \$262\.000/);
  assert.match(html, /6\. = Ganancia estimada después del diezmo<\/span>\s*<strong class="num">\$2\.358\.000/);
  assert.doesNotMatch(html, /provisional, no descontado/);
});

test("summary fallback renders zero counters instead of undefined values", () => {
  const modelo = crearResumenModelo({
    meta: { hoyISO: "2026-12-05" },
    config: { selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" } },
    citas: [],
    cobros: [],
    pacientes: [],
    servicios: []
  });
  const html = representarResumenVista(modelo);

  assert.match(html, /Sin cobros registrados/);
  assert.match(html, /0 \/ 0/);
  assert.doesNotMatch(html, /undefined/);
});

test("summary distingue un cero sin movimientos de un resultado cero con movimientos", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: { selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" } },
    citas: [],
    cobros: [],
    pacientes: [],
    servicios: []
  };
  const sinMovimientos = representarResumenVista(crearResumenModelo(estado));
  const modeloConMovimientos = crearResumenModelo(estado, {
    ingresos: 100000,
    totalGastos: 100000,
    gananciaAntesDiezmo: 0,
    diezmoReglaConfigurada: false,
    diezmoTipo: null,
    diezmoPorcentaje: 0,
    diezmoBaseMonto: 0,
    diezmoMonto: 0,
    saldoDisponible: 0,
    pendienteCobro: 0,
    citasPendientesCobro: [],
    cobrosCount: 1,
    gastosCount: 1,
    citasCount: 0,
    citasRealizadasCount: 0
  });
  const conResultadoCero = representarResumenVista(modeloConMovimientos);

  assert.match(sinMovimientos, /summary-result-banner is-empty/);
  assert.match(sinMovimientos, /Sin movimientos en este período/);
  assert.match(conResultadoCero, /summary-result-banner is-zero/);
  assert.match(sinMovimientos, /No hay ingresos ni gastos registrados en este período/);
  assert.match(conResultadoCero, /Hay movimientos registrados en este período; el resultado total es \$0/);
});

test("summary places the current-period action inside the period navigator", () => {
  const estado = construirEstadoFrontend("2026-12-05");
  estado.config.selectorGlobal = {
    ...estado.config.selectorGlobal,
    opcion: "1m",
    modoPeriodo: "calendario",
    fechaReferencia: "2026-11-10"
  };
  const html = representarResumenVista(crearResumenModelo(estado));
  const barraNavegacion = html.slice(
    html.indexOf('<div class="summary-period-navigation">'),
    html.indexOf('<div class="summary-toolbar')
  );
  const accionesPeriodo = html.slice(
    html.indexOf('<div class="summary-period-actions">'),
    html.indexOf("</div>\n  </div>\n\n  <section class=\"hero-card\"")
  );

  assert.match(barraNavegacion, /data-period-step="today"[^>]*aria-label="Volver al período actual"/);
  assert.match(accionesPeriodo, /data-period-customize/);
  assert.doesNotMatch(accionesPeriodo, /data-period-step="today"/);
});

test("summary period controls render before the backend metrics request completes", async () => {
  let resolverMetricas;
  const metricasPendientes = new Promise((resolve) => {
    resolverMetricas = resolve;
  });
  const estado = construirEstadoFrontend("2026-12-05");
  estado.config.selectorGlobal = {
    ...estado.config.selectorGlobal,
    opcion: "1m",
    modoPeriodo: "rango",
    fechaReferencia: "2026-12-10",
    customStart: "2026-12-10",
    customEnd: "2027-01-10"
  };
  const container = {
    ownerDocument: { createElement: () => ({ innerHTML: "", querySelector: () => null }) },
    innerHTML: "",
    querySelector: () => null,
    querySelectorAll: () => []
  };
  const controlador = crearResumenControlador({
    store: {
      fetchMetrics: () => metricasPendientes,
      saveState() {}
    },
    onRender() {}
  });

  controlador.render(container, estado);

  assert.match(container.innerHTML, /data-period-customize/);
  assert.match(container.innerHTML, /Actualizando cifras del período/);
  assert.match(container.innerHTML, /10 dic 2026 al 10 ene 2027/);
  assert.match(container.innerHTML, /hero-amount num">—/);

  resolverMetricas({
    ingresos: 100000,
    totalGastos: 0,
    gananciaAntesDiezmo: 100000,
    diezmoMonto: 0,
    saldoDisponible: 100000,
    pendienteCobro: 0,
    citasPendientesCobro: [],
    cobrosCount: 1,
    citasCount: 0,
    citasRealizadasCount: 0
  });
  await new Promise((resolve) => setImmediate(resolve));
});

test("income view does not duplicate navigation to the Agenda section", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 50000,
      ingresosPorMedio: [{ method: "Transferencia", total: 50000, count: 1 }],
      pendienteCobro: 30000,
      citasPendientesCobro: [{
        id: "appointment-1",
        pacienteId: "patient-1",
        fecha: "2026-12-02",
        inicio: "10:00",
        lugar: "Domicilio",
        estado: "realizada",
        saldoPendiente: 30000
      }],
      cobrosCount: 1
    }
  });
  const html = representarMoneyVista(modelo);

  assert.doesNotMatch(html, /income-guidance|callout-info/);
  assert.doesNotMatch(html, /btnGoAgendaFromIng|Ir a Agenda/);
});

test("income view shows individual appointment payments without the removed group action", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    pacientes: [{ id: "patient-1", nombre: "Laura" }],
    citas: [
      {
        id: "appointment-1",
        pacienteId: "patient-1",
        fecha: "2026-12-02",
        inicio: "10:00",
        valor: 80000,
        estado: "realizada"
      }
    ],
    cobros: [
      {
        id: "individual-payment",
        citaId: "appointment-1",
        fecha: "2026-12-03",
        monto: 50000,
        medio: "Transferencia",
        pagador: "Laura",
        nota: "Cita cobrada"
      }
    ],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 50000,
      ingresosPorMedio: [{ method: "Transferencia", total: 50000, count: 1 }],
      pendienteCobro: 30000,
      citasPendientesCobro: [{
        id: "appointment-1",
        pacienteId: "patient-1",
        fecha: "2026-12-02",
        inicio: "10:00",
        lugar: "Domicilio",
        estado: "realizada",
        saldoPendiente: 30000
      }],
      cobrosCount: 1
    }
  });
  const html = representarMoneyVista(modelo);

  assert.doesNotMatch(html, /Varias citas|Cobrar varias citas/);
  assert.match(html, /badge badge-teal">Cita/);
  assert.match(html, /Cita cobrada/);
});

test("income view filters by origin and keeps the source breakdown", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    fuentesIngresos: [{
      id: "source_independent",
      nombre: "Trabajo independiente",
      descripcion: "",
      color: "#14b8a6",
      activa: true,
      creadoEn: "2026-12-01T10:00:00.000Z"
    }],
    citas: [],
    cobros: [
      {
        id: "appointment-payment",
        citaId: "appointment-1",
        fecha: "2026-12-03",
        monto: 50000,
        medio: "Efectivo",
        pagador: "Laura",
        nota: "Sesión"
      },
      {
        id: "manual-payment",
        citaId: null,
        origen: "manual",
        fuenteIngresoId: "source_independent",
        concepto: "Asesoría",
        periodoId: "period_2026-12-01_2026-12-31",
        fecha: "2026-12-04",
        monto: 30000,
        medio: "Transferencia",
        pagador: "Cliente externo",
        nota: ""
      }
    ],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const serverMetrics = {
    ingresos: 80000,
    ingresosPorMedio: [
      { method: "Efectivo", total: 50000, count: 1 },
      { method: "Transferencia", total: 30000, count: 1 }
    ],
    pendienteCobro: 0,
    citasPendientesCobro: [],
    cobrosCount: 2
  };
  const modeloCompleto = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics
  });
  const htmlCompleto = representarMoneyVista(modeloCompleto);
  assert.equal(modeloCompleto.incomeTotal, 80000);
  assert.deepEqual(modeloCompleto.incomeFilterOptions.map((opcion) => opcion.id), [
    "all",
    "manual",
    "appointments"
  ]);
  assert.match(htmlCompleto, /Registrar ingreso/);
  assert.match(htmlCompleto, /Trabajo independiente/);
  assert.match(htmlCompleto, /Asesoría/);
  assert.match(htmlCompleto, /Manual/);

  const modeloLegado = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    incomeFilter: "source:source_independent",
    serverMetrics
  });
  assert.equal(modeloLegado.incomeFilter, "all");
  assert.equal(modeloLegado.incomeTotal, 80000);
  assert.deepEqual(modeloLegado.cobros.map((pago) => pago.id), [
    "manual-payment",
    "appointment-payment"
  ]);

  const modeloManuales = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    incomeFilter: "manual",
    serverMetrics
  });
  assert.equal(modeloManuales.incomeTotal, 30000);
  assert.deepEqual(modeloManuales.incomeOrigins, [
    { label: "Citas", total: 0 },
    { label: "Manuales", total: 30000 }
  ]);
  assert.deepEqual(modeloManuales.incomeSourceBreakdown, [{
    id: "source_independent",
    label: "Trabajo independiente",
    color: "#14b8a6",
    total: 30000
  }]);

  const modeloCitas = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    incomeFilter: "appointments",
    serverMetrics
  });
  assert.equal(modeloCitas.incomeTotal, 50000);
  assert.deepEqual(modeloCitas.cobros.map((pago) => pago.id), ["appointment-payment"]);
});

test("empty money summary explains how its comparison will populate", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" },
      periodicidades: {}
    },
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos"
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Análisis financiero/);
  assert.match(html, /Cuando registres ingresos o gastos/);
  assert.match(html, /id="btnExportFinanceCsv"/);
  assert.match(html, /id="btnPrintFinanceReport"/);
  assert.doesNotMatch(html, /Ver historial y PDF multiperíodo/);
  assert.match(html, /finance-report-cover/);
  assert.match(html, /Registro contable y movimientos/);
  assert.match(html, /<rect x="20" y="92" width="34" height="0"/);
});

test("financial report separates cash movements, pending items, tithe, and savings", () => {
  const estado = {
    meta: { hoyISO: "2026-12-08" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-08" },
      periodicidades: {}
    },
    pacientes: [{ id: "patient-1", nombre: "Laura" }],
    cobros: [
      {
        id: "income-1",
        fecha: "2026-12-02",
        monto: 1250000,
        origen: "manual",
        concepto: "Tratamiento",
        medio: "Transferencia"
      },
      {
        id: "refund-1",
        fecha: "2026-12-03",
        monto: 250000,
        esDevolucion: true,
        medio: "Efectivo"
      }
    ],
    otrosGastos: [
      {
        id: "expense-1",
        fecha: "2026-12-04",
        fechaPago: "2026-12-04",
        valor: 100000,
        categoria: "Consultorio",
        estadoPago: "pagado"
      },
      {
        id: "expense-pending",
        fecha: "2026-12-05",
        fechaOcurrencia: "2026-12-05",
        valor: 40000,
        categoria: "Transporte",
        estadoPago: "pendiente"
      }
    ],
    categoriasGastos: [
      { nombre: "Consultorio", frecuencia: "Mensual", tipo: "Trabajo" },
      { nombre: "Transporte", frecuencia: "Ocasional", tipo: "Personal" }
    ],
    apartados: [
      {
        id: "apa_diezmo",
        nombre: "Diezmo",
        destino: "Iglesia",
        deducciones: [{
          inicio: "2026-12-01",
          fin: "2026-12-31",
          monto: 100000,
          gananciaNeta: 1000000,
          estado: "definitivo"
        }],
        entregas: [{ id: "tithe-1", fecha: "2026-12-06", monto: 50000, destino: "Iglesia" }]
      },
      {
        id: "apa_vacaciones",
        nombre: "Vacaciones",
        entregas: [{ id: "saving-1", fecha: "2026-12-07", monto: 20000, nombreRegla: "Vacaciones" }]
      }
    ]
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 1000000,
      totalGastos: 100000,
      totalGastosTrabajo: 100000,
      totalGastosPersonales: 0,
      totalGastosSinClasificar: 0,
      diezmoMonto: 100000,
      diezmoProvisional: 0,
      diezmoReglaConfigurada: true,
      diezmoTipo: "porcentaje",
      diezmoPorcentaje: 10,
      diezmoBaseMonto: 1000000,
      saldoDisponible: 900000,
      gananciaAntesDiezmo: 1000000,
      resultadoReal: 900000,
      resultadoProyectado: 900000,
      ingresosProyectados: 1000000,
      gastosProyectados: 100000,
      ingresosPorMedio: [],
      cobrosCount: 2,
      pendienteCobro: 30000,
      citasPendientesCobro: [{
        id: "appointment-1",
        pacienteId: "patient-1",
        fecha: "2026-12-05",
        inicio: "10:00",
        saldoPendiente: 30000
      }],
      citasCount: 1,
      citasRealizadasCount: 1,
      apartadosDetalle: [{
        nombre: "Vacaciones",
        baseMonto: 900000,
        debia: 180000,
        entregado: 20000,
        falta: 160000
      }]
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Libro de caja del período/);
  assert.match(html, /Cobro de cita|Ingreso manual/);
  assert.match(html, /Entrega de diezmo/);
  assert.match(html, /Aporte: Vacaciones/);
  assert.match(html, /Pendiente de pago/);
  assert.match(html, /Saldo por cobrar · Laura/);
  assert.match(html, /Cálculo del diezmo · no es una entrega de efectivo/);
  assert.match(html, /Apartados de ahorro · valores de la regla, no movimientos/);
  assert.match(html, /FISIOCLARA · LIBRO DE CAJA · 1 al 31 dic 2026 · COP/);
  assert.match(html, /<td class="finance-report-number">\$1\.250\.000<\/td>/);
  assert.match(html, /<td class="finance-report-number">\$420\.000<\/td>/);
  assert.match(html, /<td class="finance-report-number">\$830\.000<\/td>/);
});

test("financial analysis chart shows complete COP amounts without compact rounding", () => {
  const estado = {
    meta: { hoyISO: "2026-12-08" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-08" },
      periodicidades: {}
    },
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 1234567,
      totalGastos: 234567,
      totalGastosTrabajo: 234567,
      totalGastosPersonales: 0,
      totalGastosSinClasificar: 0,
      diezmoMonto: 50000,
      diezmoProvisional: 12345,
      diezmoProvisionalBaseMonto: 123450,
      diezmoProvisionalInicio: "2026-12-08",
      diezmoProvisionalFin: "2026-12-14",
      diezmoReglaConfigurada: true,
      diezmoTipo: "porcentaje",
      diezmoPorcentaje: 10,
      diezmoBaseMonto: 500000,
      saldoDisponible: 950000,
      saldoEstimado: 937655,
      gananciaAntesDiezmo: 1000000,
      resultadoReal: 1000000,
      resultadoProyectado: 1000000,
      ingresosProyectados: 1234567,
      gastosProyectados: 234567,
      ingresosPorMedio: [],
      cobrosCount: 1,
      pendienteCobro: 0,
      citasPendientesCobro: [],
      citasCount: 1,
      citasRealizadasCount: 1,
      activeFrequency: "Mensual"
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /class="money-chart-value-row"[\s\S]*Ingresos[\s\S]*\$1\.234\.567/);
  assert.match(html, /class="money-chart-value-row"[\s\S]*Gastos[\s\S]*\$234\.567/);
  assert.match(html, /class="money-chart-value-row"[\s\S]*Diezmo aprox\.[\s\S]*\$62\.345/);
  assert.match(html, /class="money-chart-value-row"[\s\S]*Estimado[\s\S]*\$937\.655/);
  assert.doesNotMatch(html, /\$1\.2M|\$234k|\$62k|\$938k/);
  assert.match(html, /Período: <strong>1 al 31 dic 2026<\/strong>/);
  assert.match(html, /Generado: <strong>8 dic 2026<\/strong>/);
});

test("financial analysis subtracts provisional tithe from the estimated balance", () => {
  const estado = {
    meta: { hoyISO: "2026-12-08" },
    config: {
      selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-08" },
      periodicidades: {}
    },
    citas: [],
    cobros: [],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "resumen",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 100000,
      totalGastos: 20000,
      totalGastosTrabajo: 20000,
      totalGastosPersonales: 0,
      totalGastosSinClasificar: 0,
      diezmoMonto: 0,
      diezmoProvisional: 8000,
      diezmoProvisionalBaseMonto: 80000,
      diezmoProvisionalInicio: "2026-12-08",
      diezmoProvisionalFin: "2026-12-14",
      diezmoFrecuencia: "Semanal",
      diezmoReglaConfigurada: true,
      diezmoTipo: "porcentaje",
      diezmoPorcentaje: 10,
      diezmoBaseMonto: 80000,
      saldoDisponible: 80000,
      saldoEstimado: 72000,
      gananciaAntesDiezmo: 80000,
      resultadoReal: 80000,
      resultadoProyectado: 80000,
      ingresosProyectados: 100000,
      gastosProyectados: 20000,
      ingresosPorMedio: [],
      cobrosCount: 1,
      pendienteCobro: 0,
      citasPendientesCobro: [],
      citasCount: 1,
      citasRealizadasCount: 1,
      activeFrequency: "Mensual"
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Diezmo estimado \(se confirma al cerrar\)/);
  assert.match(html, /Cálculo aproximado para 8 dic 2026–14 dic 2026; se confirma al cerrar/);
  assert.match(html, /Ganancia estimada después del diezmo/);
  assert.match(html, /\$72\.000/);
  assert.match(html, /<details class="analysis-details">/);
  assert.match(html, /Detalle financiero del período/);
  assert.match(html, /<details class="analysis-details">[\s\S]*class="ind-grid"/);
  assert.doesNotMatch(html, /<details class="analysis-details"[^>]*open/);
});

test("all external modal templates parse cleanly without unresolved tags", async () => {
  const manifestRuta = path.join(ROOT, "templates/modals/manifest.json");
  const manifest = JSON.parse(await fs.readFile(manifestRuta, "utf8"));

  for (const nombre of Object.keys(manifest)) {
    const representado = representarPlantilla(nombre, {});
    assert.doesNotMatch(representado, /{{[^}]+}}/, `${nombre} should resolve every interpolation tag`);
  }
});

test("expense calculator template includes scientific keys and formula variables", () => {
  const html = representarPlantilla("modal-expense-register-category", {
    frequencies: [{ name: "Ocasional", selected: true }],
    defaultStart: "2026-12-17",
    defaultEnd: "2026-12-17",
    defaultPaymentDate: "2026-12-17",
    minDate: "2026-12-01",
    maxDate: "2026-12-31",
    periodLabel: "Diciembre",
  });

  assert.match(html, /id="registroGastoDesde"/);
  assert.match(html, /id="registroGastoHasta"/);
  assert.match(html, /id="registroGastoEstadoPago"/);
  assert.match(html, /id="registroGastoFechaPago"/);
  assert.match(html, /Valor por gasto/);
  assert.doesNotMatch(html, /<details class="expense-formula-editor" open>/);
  assert.match(html, /id="expenseFormulaKeypad"/);
  assert.match(html, /data-formula-insert="raiz\(\)"/);
  assert.match(html, /data-formula-insert="\^"/);
  assert.match(html, /data-formula-insert="porcentaje\(\, \)"/);
  assert.match(html, /id="expenseFormulaVariables"/);
  assert.match(html, /id="expenseFormulaResult"/);
});

test("income view renders payment method breakdown for Nequi, Daviplata, bank account, and cash", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: { selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-05" }, periodicidades: {} },
    pacientes: [],
    citas: [],
    cobros: [
      { id: "c1", fecha: "2026-12-05", monto: 80000, medio: "Nequi", pagador: "Ana" },
      { id: "c2", fecha: "2026-12-05", monto: 40000, medio: "Efectivo", pagador: "Luis" }
    ],
    otrosGastos: [],
    categoriasGastos: [],
    apartados: []
  };
  const modelo = crearMoneyModelo(estado, {
    tab: "ingresos",
    periodSource: "global",
    expenseFrequency: "Todos",
    serverMetrics: {
      ingresos: 120000,
      ingresosPorMedio: [
        { method: "Nequi", total: 80000, count: 1 },
        { method: "Daviplata", total: 0, count: 0 },
        { method: "Cuenta bancaria", total: 0, count: 0 },
        { method: "Efectivo", total: 40000, count: 1 }
      ],
      pendienteCobro: 0,
      citasPendientesCobro: [],
      cobrosCount: 2
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Por medio de pago/);
  assert.match(html, /Nequi/);
  assert.match(html, /\$80\.000/);
  assert.match(html, /Daviplata/);
  assert.match(html, /Cuenta bancaria/);
  assert.match(html, /Efectivo/);
  assert.match(html, /\$40\.000/);
});

test("summary view renders today's appointments without duplicating creation buttons", () => {
  const html = representarResumenVista({
    periodOptions: [{ id: "1m", label: "Mensual" }],
    config: { opcion: "1m" },
    range: { label: "1 al 31 dic 2026" },
    selectedOption: { id: "1m", label: "Mensual" },
    todayAppointments: [
      {
        id: "cit_hoy",
        start: "14:00",
        end: "15:00",
        personName: "María Gómez",
        place: "Domicilio",
        serviceSummary: "Fisioterapia",
        valueFormatted: "$80.000",
        status: "programada",
        canComplete: true,
        canCollect: false,
        isPaid: false
      }
    ],
    metrics: {
      ingresos: 0,
      totalGastos: 0,
      gananciaAntesDiezmo: 0,
      diezmoReglaConfigurada: false,
      diezmoTipo: "",
      diezmoPorcentaje: 0,
      diezmoBaseMonto: 0,
      diezmoMonto: 0,
      cobrosCount: 0,
      citasCount: 1,
      citasRealizadasCount: 0,
      saldoDisponible: 0,
      citasPendientesCobro: [],
      pendienteCobro: 0
    },
    formatCOP: (v) => `$${v}`
  });

  assert.doesNotMatch(html, /btnQuickNewCita|btnQuickNewGasto|btnQuickCobro|btnHoyPendientes|Citas realizadas por cobrar/);
  assert.match(html, /Hoy en tu agenda \(1\)/);
  assert.match(html, /María Gómez/);
  assert.match(html, /data-summary-complete="cit_hoy"/);
});

test("agenda updates filtered appointments and period summary when switching Diario, Semanal, and Mensual", () => {
  const estado = {
    meta: { hoyISO: "2026-12-05" },
    config: { selectorGlobal: { opcion: "1d", fechaReferencia: "2026-12-05" } },
    servicios: [{ id: "srv_1", nombre: "Terapia", duracionMin: 60, valor: 80000, lugar: "Domicilio" }],
    pacientes: [{ id: "pac_1", nombre: "Laura", servicioIds: ["srv_1"] }],
    citas: [
      { id: "c_hoy", pacienteId: "pac_1", servicioIds: ["srv_1"], fecha: "2026-12-05", inicio: "10:00", fin: "11:00", valor: 80000, estado: "programada" },
      { id: "c_sem", pacienteId: "pac_1", servicioIds: ["srv_1"], fecha: "2026-12-02", inicio: "10:00", fin: "11:00", valor: 80000, estado: "realizada" },
      { id: "c_mes", pacienteId: "pac_1", servicioIds: ["srv_1"], fecha: "2026-12-20", inicio: "10:00", fin: "11:00", valor: 80000, estado: "programada" }
    ],
    cobros: []
  };

  const diarioHtml = representarAgendaVista(crearAgendaModelo(estado, { tab: "citas", viewMode: "1d", selectedDate: "2026-12-05" }));
  assert.match(diarioHtml, /1 cita en este período · Diario \(5 dic 2026\)/);
  assert.match(diarioHtml, /class="agenda-tab-count">3<\/span>/);
  assert.match(diarioHtml, /La pestaña «Citas» muestra el total de citas de todos los períodos; esta lista solo incluye el período seleccionado\./);

  const semanalHtml = representarAgendaVista(crearAgendaModelo(estado, { tab: "citas", viewMode: "7d", selectedDate: "2026-12-05" }));
  assert.match(semanalHtml, /2 citas en este período · Semanal \(30 nov al 6 dic 2026\)/);

  const mensualHtml = representarAgendaVista(crearAgendaModelo(estado, { tab: "citas", viewMode: "1m", selectedDate: "2026-12-05" }));
  assert.match(mensualHtml, /3 citas en este período · Mensual \(1 al 31 dic 2026\)/);
});

test("agenda status filter buttons render the selected appointment subset", () => {
  const estado = {
    meta: { hoyISO: "2026-12-10" },
    config: { selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-10" } },
    servicios: [{ id: "srv_1", nombre: "Terapia", duracionMin: 60, valor: 80000, lugar: "Domicilio" }],
    pacientes: [
      { id: "pac_ana", nombre: "Ana Belén", servicioIds: ["srv_1"] },
      { id: "pac_bruno", nombre: "Bruno Rojas", servicioIds: ["srv_1"] },
      { id: "pac_carla", nombre: "Carla Méndez", servicioIds: ["srv_1"] },
      { id: "pac_diego", nombre: "Diego Paredes", servicioIds: ["srv_1"] },
      { id: "pac_elena", nombre: "Elena Suárez", servicioIds: ["srv_1"] },
      { id: "pac_fabian", nombre: "Fabián Torres", servicioIds: ["srv_1"] }
    ],
    citas: [
      { id: "c_ana", pacienteId: "pac_ana", servicioIds: ["srv_1"], fecha: "2026-12-10", inicio: "09:00", fin: "10:00", valor: 80000, estado: "programada" },
      { id: "c_bruno", pacienteId: "pac_bruno", servicioIds: ["srv_1"], fecha: "2026-12-10", inicio: "10:00", fin: "11:00", valor: 80000, estado: "confirmada" },
      { id: "c_carla", pacienteId: "pac_carla", servicioIds: ["srv_1"], fecha: "2026-12-10", inicio: "11:00", fin: "12:00", valor: 80000, estado: "realizada" },
      { id: "c_diego", pacienteId: "pac_diego", servicioIds: ["srv_1"], fecha: "2026-12-10", inicio: "12:00", fin: "13:00", valor: 80000, estado: "realizada" },
      { id: "c_elena", pacienteId: "pac_elena", servicioIds: ["srv_1"], fecha: "2026-12-10", inicio: "13:00", fin: "14:00", valor: 80000, estado: "cancelada" },
      { id: "c_fabian", pacienteId: "pac_fabian", servicioIds: ["srv_1"], fecha: "2026-12-10", inicio: "14:00", fin: "15:00", valor: 80000, estado: "no_asistio" }
    ],
    cobros: [{ id: "p_diego", citaId: "c_diego", fecha: "2026-12-10", monto: 80000 }]
  };
  const statusIds = ["todas", "pendientes", "realizadas", "por_cobrar"];
  const crearBotonFiltro = (id) => {
    const listeners = new Map();
    return {
      getAttribute: (name) => name === "data-agenda-status-filter" ? id : null,
      addEventListener: (event, listener) => listeners.set(event, listener),
      click: () => listeners.get("click")?.()
    };
  };
  const container = {
    html: "",
    buttons: [],
    set innerHTML(html) {
      this.html = html;
      this.buttons = statusIds.map(crearBotonFiltro);
    },
    querySelectorAll(selector) {
      return selector === "[data-agenda-status-filter]" ? this.buttons : [];
    },
    querySelector() { return null; }
  };
  const controlador = crearAgendaControlador({
    store: {},
    modals: {},
    onRender: () => {}
  });
  controlador.render(container, estado);
  assert.doesNotMatch(container.html, /btnAgendaCobroAgrupado|Cobrar varias citas/);
  assert.match(container.html, />Todos</);
  assert.match(container.html, />Realizados</);

  const comprobarFiltro = (id, incluidos, excluidos) => {
    container.buttons.find((button) => button.getAttribute("data-agenda-status-filter") === id).click();
    for (const nombre of incluidos) assert.ok(container.html.includes(nombre), `${id} debe mostrar ${nombre}`);
    for (const nombre of excluidos) assert.ok(!container.html.includes(nombre), `${id} no debe mostrar ${nombre}`);
    assert.match(container.html, new RegExp(`aria-selected="true" class="pill-tab active" data-agenda-status-filter="${id}"`));
  };

  comprobarFiltro("pendientes", ["Ana Belén", "Bruno Rojas"], ["Carla Méndez", "Diego Paredes", "Elena Suárez", "Fabián Torres"]);
  comprobarFiltro("realizadas", ["Carla Méndez", "Diego Paredes"], ["Ana Belén", "Bruno Rojas", "Elena Suárez", "Fabián Torres"]);
  comprobarFiltro("por_cobrar", ["Carla Méndez"], ["Ana Belén", "Bruno Rojas", "Diego Paredes", "Elena Suárez", "Fabián Torres"]);
  comprobarFiltro("todas", ["Ana Belén", "Bruno Rojas", "Carla Méndez", "Diego Paredes", "Elena Suárez", "Fabián Torres"], []);

  const estadoSinPendientes = structuredClone(estado);
  estadoSinPendientes.cobros.push({ id: "p_carla", citaId: "c_carla", fecha: "2026-12-10", monto: 80000 });
  const modeloSinPendientes = crearAgendaModelo(estadoSinPendientes, {
    tab: "citas",
    viewMode: "1m",
    selectedDate: "2026-12-10"
  });
  assert.doesNotMatch(representarAgendaVista(modeloSinPendientes), /btnAgendaCobroAgrupado/);
});

test("agenda view formats no_asistio clearly and limits domicilio surcharge indicator to domicilio services", () => {
  const estado = {
    meta: { hoyISO: "2026-12-10" },
    config: { selectorGlobal: { opcion: "1m", fechaReferencia: "2026-12-10" } },
    servicios: [
      { id: "srv_consultorio", nombre: "Fisioterapia consultorio", valor: 90000, recargoDomicilio: 20000, duracionMin: 60, lugar: "Consultorio" },
      { id: "srv_domicilio", nombre: "Fisioterapia domicilio", valor: 100000, recargoDomicilio: 15000, duracionMin: 60, lugar: "Domicilio" }
    ],
    pacientes: [
      { id: "pac_1", nombre: "Ana Belén", tel: "3001112233" },
      { id: "pac_2", nombre: "Bruno Rojas", tel: "3004445566" }
    ],
    citas: [
      { id: "c_no", pacienteId: "pac_1", servicioIds: ["srv_consultorio"], fecha: "2026-12-10", inicio: "09:00", fin: "10:00", valor: 90000, estado: "no_asistio" },
      { id: "c_dom", pacienteId: "pac_2", servicioIds: ["srv_domicilio"], fecha: "2026-12-10", inicio: "10:30", fin: "11:30", valor: 115000, estado: "confirmada" }
    ],
    cobros: []
  };

  const citasHtml = representarAgendaVista(crearAgendaModelo(estado, {
    tab: "citas",
    viewMode: "1m",
    selectedDate: "2026-12-10"
  }));
  assert.match(citasHtml, /No asistió/);
  assert.doesNotMatch(citasHtml, />no_asistio</);

  const serviciosHtml = representarAgendaVista(crearAgendaModelo(estado, {
    tab: "servicios",
    viewMode: "1m",
    selectedDate: "2026-12-10"
  }));
  const cardConsultorio = serviciosHtml.match(/data-edit-srv="srv_consultorio"[\s\S]*?<\/button>/)?.[0] || "";
  assert.doesNotMatch(cardConsultorio, /por domicilio/);
  assert.match(serviciosHtml, /Fisioterapia domicilio[\s\S]*?\+\$15\.000 por domicilio/);
});
