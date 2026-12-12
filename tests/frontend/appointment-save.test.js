import test from "node:test";
import assert from "node:assert/strict";
import { guardarCita } from "../../frontend/src/controllers/modals/appointment-save.js";

function crearPanelMock(values = {}) {
  const conflictoClasses = new Set(["hidden"]);
  const conflictoCuadro = {
    textContent: "",
    classList: {
      add: (cls) => conflictoClasses.add(cls),
      remove: (cls) => conflictoClasses.delete(cls),
      has: (cls) => conflictoClasses.has(cls)
    }
  };
  const defaults = {
    "#citPac": "pac_1",
    "#citFecha": "2026-12-06",
    "#citInicio": "16:00",
    "#citValor": "70000",
    "#citLugar": "Consultorio Norte",
    "#citNota": "Sin datos clínicos",
    "#citRec": "single",
    "#citRecDays": "",
    "#citRecInterval": "1",
    "#citRecCount": "4",
    "#citRecEndDate": "2027-01-03",
    "#citEditScope": "one",
    "#citFechaCobro": "2026-12-06",
    "#citMontoPagado": "70000",
    "#citEstado": "programada",
    ...values
  };
  return {
    conflictBox: conflictoCuadro,
    conflictClasses: conflictoClasses,
    querySelector(selector) {
      if (selector === "#citConflictBox") return conflictoCuadro;
      if (selector === "#citRepetir") return { checked: Boolean(values["#citRepetir"]) };
      if (selector === 'input[name="citRecEnd"]:checked') {
        return { value: values.endMode || "count" };
      }
      if (selector in defaults) return { value: defaults[selector] };
      return null;
    },
    querySelectorAll(selector) {
      if (selector === "[data-cit-weekday]:checked") {
        return (values.weekdays || []).map((valor) => ({ value: String(valor) }));
      }
      return [];
    }
  };
}

function crearSampleEstado() {
  return {
    meta: { hoyISO: "2026-12-06" },
    config: {
      selectorGlobal: {
        opcion: "1m",
        fechaReferencia: "2026-12-06",
        modoPeriodo: "calendario"
      }
    },
    servicios: [
      { id: "srv_masaje", nombre: "Masaje terapéutico", duracionMin: 45, valor: 70000, lugar: "Consultorio" }
    ],
    pacientes: [
      {
        id: "pac_1",
        nombre: "Ervin Caravali",
        pagador: "El mismo paciente",
        servicioIds: ["srv_masaje"],
        activo: true
      }
    ],
    citas: [],
    seriesCitas: [],
    cobros: [],
    periodosFinancieros: [],
    auditoria: []
  };
}

test("saveAppointment schedules a new unpaid appointment with value and note", async () => {
  const estado = crearSampleEstado();
  const panel = crearPanelMock({ "#citNota": "Confirmar portería" });
  let guardado = false;
  let cerrado = false;
  let representado = false;
  const toasts = [];
  const audits = [];

  await guardarCita({
    sheet: panel,
    state: estado,
    existing: null,
    close: () => {
      cerrado = true;
    },
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: false,
    selectedPaymentMethod: "Efectivo",
    serviceSelectionTouched: false,
    appointmentValueTouched: false,
    store: {
      genId: (prefix) => `${prefix}_100`,
      addAudit: (...argumentos) => audits.push(argumentos),
      saveState: () => {
        guardado = true;
      }
    },
    toast: (msg) => toasts.push(msg),
    confirm: async () => true,
    onRender: () => {
      representado = true;
    }
  });

  assert.equal(guardado, true);
  assert.equal(cerrado, true);
  assert.equal(representado, true);
  assert.equal(estado.citas.length, 1);
  assert.deepEqual(estado.citas[0], {
    id: "cit_100_1",
    pacienteId: "pac_1",
    servicioIds: ["srv_masaje"],
    fecha: "2026-12-06",
    inicio: "16:00",
    fin: "16:45",
    lugar: "Consultorio Norte",
    valor: 70000,
    estado: "programada",
    nota: "Confirmar portería"
  });
  assert.equal(estado.cobros.length, 0);
  assert.equal(audits.length, 1);
  assert.match(toasts[0], /Cita agendada/);
});

test("saveAppointment schedules a paid appointment and registers payment", async () => {
  const estado = crearSampleEstado();
  const panel = crearPanelMock({
    "#citInicio": "09:00",
    "#citMontoPagado": "70000",
    "#citFechaCobro": "2026-12-06"
  });

  await guardarCita({
    sheet: panel,
    state: estado,
    existing: null,
    close: () => {},
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: true,
    selectedPaymentMethod: "Nequi",
    serviceSelectionTouched: false,
    appointmentValueTouched: false,
    store: {
      genId: (prefix) => `${prefix}_200`,
      addAudit: () => {},
      saveState: () => {}
    },
    toast: () => {},
    confirm: async () => true,
    onRender: () => {}
  });

  assert.equal(estado.citas.length, 1);
  assert.equal(estado.cobros.length, 1);
  assert.deepEqual(estado.cobros[0], {
    id: "cob_200",
    citaId: "cit_200_1",
    periodoId: "period_2026-12-01_2026-12-31",
    fecha: "2026-12-06",
    monto: 70000,
    medio: "Nequi",
    pagador: "Ervin Caravali",
    nota: "Sin datos clínicos",
    esDevolucion: false
  });
});

test("saveAppointment creates a series using selected weekdays and stores its rule", async () => {
  const estado = crearSampleEstado();
  const panel = crearPanelMock({
    "#citFecha": "2026-12-07",
    "#citRepetir": true,
    "#citRecInterval": "2",
    "#citRecCount": "5",
    weekdays: [1, 3]
  });
  let guardado = false;

  await guardarCita({
    sheet: panel,
    state: estado,
    existing: null,
    close: () => {},
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: false,
    selectedPaymentMethod: "Efectivo",
    serviceSelectionTouched: false,
    appointmentValueTouched: false,
    store: {
      genId: (prefix) => `${prefix}_500`,
      addAudit: () => {},
      saveState: () => {
        guardado = true;
      }
    },
    toast: () => {},
    confirm: async () => true,
    onRender: () => {}
  });

  assert.equal(guardado, true);
  assert.deepEqual(estado.citas.map((cita) => cita.fecha), [
    "2026-12-07",
    "2026-12-09",
    "2026-12-21",
    "2026-12-23",
    "2027-01-04"
  ]);
  assert.equal(new Set(estado.citas.map((cita) => cita.serieId)).size, 1);
  assert.deepEqual(estado.seriesCitas, [{
    id: "serie_cita_500",
    fechaInicio: "2026-12-07",
    frecuenciaSemanas: 2,
    diasSemana: [1, 3],
    fin: { tipo: "cantidad", cantidad: 5 }
  }]);
});

test("saveAppointment updates an existing appointment including note and status", async () => {
  const estado = crearSampleEstado();
  estado.citas.push({
    id: "cit_existing",
    pacienteId: "pac_1",
    servicioIds: ["srv_masaje"],
    fecha: "2026-12-06",
    inicio: "10:00",
    fin: "10:45",
    lugar: "Consultorio Norte",
    valor: 70000,
    estado: "programada",
    nota: ""
  });
  const panel = crearPanelMock({
    "#citInicio": "10:30",
    "#citValor": "75000",
    "#citNota": "Nota actualizada",
    "#citEstado": "confirmada"
  });

  let guardado = false;
  await guardarCita({
    sheet: panel,
    state: estado,
    existing: estado.citas[0],
    close: () => {},
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: false,
    selectedPaymentMethod: "Efectivo",
    serviceSelectionTouched: false,
    appointmentValueTouched: true,
    store: {
      genId: (prefix) => `${prefix}_300`,
      addAudit: () => {},
      saveState: () => {
        guardado = true;
      }
    },
    toast: () => {},
    confirm: async () => true,
    onRender: () => {}
  });

  assert.equal(guardado, true);
  assert.equal(estado.citas[0].valor, 75000);
  assert.equal(estado.citas[0].nota, "Nota actualizada");
  assert.equal(estado.citas[0].estado, "confirmada");
  assert.equal(estado.citas[0].fin, "11:15");
});

test("editing this and future appointments splits the series and preserves earlier dates", async () => {
  const estado = crearSampleEstado();
  estado.seriesCitas.push({
    id: "series-1",
    fechaInicio: "2026-12-07",
    frecuenciaSemanas: 1,
    diasSemana: [1],
    fin: { tipo: "cantidad", cantidad: 4 }
  });
  estado.citas.push(...["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"].map((fecha, indice) => ({
    id: `appointment-${indice + 1}`,
    serieId: "series-1",
    pacienteId: "pac_1",
    servicioIds: ["srv_masaje"],
    fecha,
    inicio: "10:00",
    fin: "10:45",
    lugar: "Consultorio Norte",
    valor: 70000,
    estado: "programada",
    nota: ""
  })));
  estado.cobros.push({ id: "payment-1", citaId: "appointment-2", monto: 10000 });
  const existente = estado.citas[1];
  const panel = crearPanelMock({
    "#citFecha": "2026-12-15",
    "#citEditScope": "future"
  });

  await guardarCita({
    sheet: panel,
    state: estado,
    existing: existente,
    close: () => {},
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: false,
    selectedPaymentMethod: "Efectivo",
    serviceSelectionTouched: false,
    appointmentValueTouched: false,
    store: {
      genId: (prefix) => `${prefix}-future`,
      addAudit: () => {},
      saveState: () => {}
    },
    toast: () => {},
    confirm: async () => true,
    onRender: () => {}
  });

  assert.deepEqual(estado.citas.map((cita) => cita.fecha), [
    "2026-12-07",
    "2026-12-15",
    "2026-12-22",
    "2026-12-29"
  ]);
  assert.equal(estado.citas[0].serieId, undefined);
  assert.equal(new Set(estado.citas.slice(1).map((cita) => cita.serieId)).size, 1);
  assert.equal(estado.seriesCitas.length, 1);
  assert.deepEqual(estado.seriesCitas[0], {
    id: "serie_cita-future",
    fechaInicio: "2026-12-15",
    frecuenciaSemanas: 1,
    diasSemana: [2],
    fin: { tipo: "cantidad", cantidad: 3 }
  });
  assert.equal(estado.cobros[0].citaId, "appointment-2");
});

test("editing only one appointment removes it from the series and leaves the rest intact", async () => {
  const estado = crearSampleEstado();
  estado.seriesCitas.push({
    id: "series-2",
    fechaInicio: "2026-12-07",
    frecuenciaSemanas: 1,
    diasSemana: [1],
    fin: { tipo: "cantidad", cantidad: 3 }
  });
  estado.citas.push(...["2026-12-07", "2026-12-14", "2026-12-21"].map((fecha, indice) => ({
    id: `single-edit-${indice + 1}`,
    serieId: "series-2",
    pacienteId: "pac_1",
    servicioIds: ["srv_masaje"],
    fecha,
    inicio: "10:00",
    fin: "10:45",
    lugar: "Consultorio Norte",
    valor: 70000,
    estado: "programada",
    nota: ""
  })));

  await guardarCita({
    sheet: crearPanelMock({ "#citEditScope": "one" }),
    state: estado,
    existing: estado.citas[1],
    close: () => {},
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: false,
    selectedPaymentMethod: "Efectivo",
    serviceSelectionTouched: false,
    appointmentValueTouched: false,
    store: {
      genId: () => "unused",
      addAudit: () => {},
      saveState: () => {}
    },
    toast: () => {},
    confirm: async () => {
      throw new Error("No debe confirmar al editar solo una cita");
    },
    onRender: () => {}
  });

  assert.equal(estado.citas[1].serieId, undefined);
  assert.deepEqual(estado.citas.filter((cita) => cita.serieId === "series-2").map((cita) => cita.fecha), [
    "2026-12-07",
    "2026-12-21"
  ]);
  assert.equal(estado.seriesCitas[0].fin.cantidad, 2);
});

test("saveAppointment blocks conflicting slots and reveals conflict box", async () => {
  const estado = crearSampleEstado();
  estado.citas.push({
    id: "cit_busy",
    pacienteId: "pac_1",
    servicioIds: ["srv_masaje"],
    fecha: "2026-12-06",
    inicio: "16:00",
    fin: "16:45",
    lugar: "Consultorio Norte",
    valor: 70000,
    estado: "programada",
    nota: ""
  });
  const panel = crearPanelMock({ "#citInicio": "16:15" });
  let guardado = false;

  await guardarCita({
    sheet: panel,
    state: estado,
    existing: null,
    close: () => {},
    getSelectedServiceIds: () => ["srv_masaje"],
    isPaid: false,
    selectedPaymentMethod: "Efectivo",
    serviceSelectionTouched: false,
    appointmentValueTouched: false,
    store: {
      genId: (prefix) => `${prefix}_400`,
      addAudit: () => {},
      saveState: () => {
        guardado = true;
      }
    },
    toast: () => {},
    confirm: async () => true,
    onRender: () => {}
  });

  assert.equal(guardado, false);
  assert.equal(estado.citas.length, 1);
  assert.equal(panel.conflictClasses.has("hidden"), false);
  assert.match(panel.conflictBox.textContent, /se cruza/);
});
