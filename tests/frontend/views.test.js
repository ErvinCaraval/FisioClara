import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGO_METHODS } from "../../frontend/src/config/constants.js";
import { cargarTemplates, representarPlantilla } from "../../frontend/src/core/templates.js";
import { crearAgendaModelo } from "../../frontend/src/presenters/agenda.js";
import { crearMoneyModelo } from "../../frontend/src/presenters/money.js";
import { representarAgendaVista } from "../../frontend/src/views/agenda.js";
import { representarMoneyVista } from "../../frontend/src/views/money.js";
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
  assert.doesNotMatch(html, /Tarifa habitual/);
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

test("person forms assign multiple catalog services and escape user input against XSS", () => {
  const html = representarPlantilla("modal-person", {
    title: "Editar persona",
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
  assert.match(html, /data-person-service="service-home"/);
  assert.match(html, /\$80\.000/);
  assert.match(html, /Laura &quot;XSS&quot; &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /Tarifa habitual|npTar/);
});

test("appointment form supports selecting and summing multiple services and includes payment methods", () => {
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
  assert.match(html, /Tipo de pago/);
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
      gastosPorTipoYFrecuencia: { Ocasional: { Trabajo: 0, Personal: 10000, "Sin clasificar": 0 } },
      obligacionesProgramadas: [],
      totalObligaciones: 0,
      totalObligacionesProgramadas: 0
    }
  });
  const html = representarMoneyVista(modelo);

  assert.match(html, /Total real del período/);
  assert.match(html, /\$10\.000/);
  assert.doesNotMatch(html, /Viajes|Transporte/);
  assert.match(html, /Alimentación/);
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
  assert.match(html, /sobre ganancia después del diezmo \(\$88\.000\)/);
  assert.match(html, /Diezmo provisional \(estimado, aún no definitivo\)/);
  assert.match(html, /Ganancia estimada después del diezmo/);
  assert.match(html, /saldo estimado después de gastos y diezmo/);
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
    isNew: false,
    isTithe: true,
    canDelete: false,
    submitLabel: "Guardar cambios"
  });

  assert.match(ahorrosFormulario, /option value="d">Ganancia después de gastos y diezmo/);
  assert.match(ahorrosFormulario, /option value="c">Ganancia después de gastos \(antes del diezmo\)/);
  assert.doesNotMatch(diezmoFormulario, /id="apBase"/);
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
    config: { opcion: "1m" },
    range: { label: "<script>periodo</script>" },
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
  assert.match(html, /Ingresos recibidos/);
  assert.match(html, /Gastos del período \(Mensual\)/);
  assert.match(html, /Categorías con frecuencia Mensual/);
  assert.match(html, /Ganancia antes del diezmo/);
  assert.match(html, /Gastos \(Mensual\)/);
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
  assert.match(html, /Diezmo provisional \(estimado, aún no definitivo\)/);
  assert.match(html, /− \$262\.000/);
  assert.match(html, /6\. = Ganancia estimada después del diezmo<\/span>\s*<strong class="num">\$2\.358\.000/);
  assert.doesNotMatch(html, /provisional, no descontado/);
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

  assert.match(html, /Los ingresos se registran al cobrar tus citas/);
  assert.doesNotMatch(html, /btnGoAgendaFromIng|Ir a Agenda/);
});

test("income view shows grouped appointment allocations and available collection action", () => {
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
        id: "grouped-payment",
        fecha: "2026-12-03",
        monto: 50000,
        medio: "Transferencia",
        pagador: "Laura",
        nota: "Pago agrupado",
        asignaciones: [{ citaId: "appointment-1", monto: 50000 }]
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

  assert.match(html, /Registrar un pago para varias citas/);
  assert.match(html, /Aplicado a: 2 dic 2026 \$50\.000/);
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

  assert.match(html, /Diezmo provisional \(estimado, aún no definitivo\)/);
  assert.match(html, /Ganancia estimada después del diezmo/);
  assert.match(html, /\$72\.000/);
});

test("all external modal templates parse cleanly without unresolved tags", async () => {
  const manifestRuta = path.join(ROOT, "templates/modals/manifest.json");
  const manifest = JSON.parse(await fs.readFile(manifestRuta, "utf8"));

  for (const nombre of Object.keys(manifest)) {
    const representado = representarPlantilla(nombre, {});
    assert.doesNotMatch(representado, /{{[^}]+}}/, `${nombre} should resolve every interpolation tag`);
  }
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
  assert.match(diarioHtml, /1 cita · Diario \(5 dic 2026\)/);

  const semanalHtml = representarAgendaVista(crearAgendaModelo(estado, { tab: "citas", viewMode: "7d", selectedDate: "2026-12-05" }));
  assert.match(semanalHtml, /2 citas · Semanal \(30 nov al 6 dic 2026\)/);

  const mensualHtml = representarAgendaVista(crearAgendaModelo(estado, { tab: "citas", viewMode: "1m", selectedDate: "2026-12-05" }));
  assert.match(mensualHtml, /3 citas · Mensual \(1 al 31 dic 2026\)/);
});
