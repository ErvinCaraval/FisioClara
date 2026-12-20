import { agregarDiasISO, fechaEnMes, siguienteRecurrenteOcurrencia } from "../calendar.js";
import { generarFechasGastoEnRango } from "../../../../shared/expense-scheduling.js";

const ACTIVE_APPOINTMENT_STATES = new Set(["programada", "confirmada"]);
const FINAL_APPOINTMENT_STATES = new Set(["realizada", "no_asistio"]);
const EXPENSE_TYPES = new Set(["Trabajo", "Personal", "Sin clasificar"]);
const MONTHS_PER_FREQUENCY = {
  Mensual: 1,
  Trimestral: 3,
  Semestral: 6,
  Anual: 12
};

function daysBetween(start, end) {
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  return Math.floor((endMs - startMs) / 86_400_000) + 1;
}

function containingPeriod(periods, movement, date) {
  if (movement.periodoId) {
    const assigned = periods.find((period) => period.id === movement.periodoId);
    if (assigned) return assigned;
  }
  return periods
    .filter((period) => date >= period.inicio && date <= period.fin)
    .sort((a, b) => daysBetween(a.inicio, a.fin) - daysBetween(b.inicio, b.fin))[0] || null;
}

function expenseMetadata(state, expense) {
  const category = (state.categoriasGastos || []).find((item) => item.nombre === expense.categoria);
  const type = EXPENSE_TYPES.has(category?.tipo)
    ? category.tipo
    : EXPENSE_TYPES.has(expense.tipo)
      ? expense.tipo
      : "Sin clasificar";
  return {
    category: expense.categoria || "Sin categoría",
    type,
    frequency: expense.frecuencia || category?.frecuencia || "Ocasional"
  };
}

function createPeriodData(period) {
  return {
    id: period.id,
    start: period.inicio,
    end: period.fin,
    days: daysBetween(period.inicio, period.fin),
    grossIncome: 0,
    grossIncomeBySource: {},
    refunds: 0,
    income: 0,
    expenses: 0,
    nonRecurringExpenses: 0,
    expensesByCategory: {},
    nonRecurringExpensesByCategory: {},
    expenseTypes: { Trabajo: 0, Personal: 0, "Sin clasificar": 0 },
    expenseFrequencies: {},
    recurringExpenses: 0,
    appointmentCount: 0,
    completedAppointments: 0,
    missedAppointments: 0,
    titheDeducted: 0,
    titheDelivered: 0,
    savingsDelivered: 0
  };
}

export function crearHistorialEconomico(state, periods) {
  const historical = periods.map(createPeriodData);
  const byId = new Map(historical.map((period) => [period.id, period]));

  for (const payment of state.cobros || []) {
    const period = containingPeriod(periods, payment, payment.fecha);
    if (!period) continue;
    const amount = Math.round(Number(payment.monto) || 0);
    const refund = payment.esDevolucion || amount < 0;
    const row = byId.get(period.id);
    const sourceId = payment.citaId || payment.origen === "cita"
      ? "__appointments__"
      : payment.fuenteIngresoId || "__unassigned__";
    if (refund) {
      row.refunds += Math.abs(amount);
    } else {
      row.grossIncome += Math.abs(amount);
      row.grossIncomeBySource[sourceId] =
        (row.grossIncomeBySource[sourceId] || 0) + Math.abs(amount);
    }
    row.income += refund ? -Math.abs(amount) : Math.abs(amount);
  }

  for (const expense of state.otrosGastos || []) {
    if (expense.estadoPago === "pendiente") continue;
    const date = expense.fechaPago || expense.fechaOcurrencia || expense.fecha;
    const period = containingPeriod(periods, expense, date);
    if (!period) continue;
    const row = byId.get(period.id);
    const amount = Math.round(Number(expense.valor) || 0);
    const metadata = expenseMetadata(state, expense);
    row.expenses += amount;
    row.expensesByCategory[metadata.category] =
      (row.expensesByCategory[metadata.category] || 0) + amount;
    row.expenseTypes[metadata.type] += amount;
    row.expenseFrequencies[metadata.frequency] =
      (row.expenseFrequencies[metadata.frequency] || 0) + amount;
    if (expense.recurrenteId) {
      row.recurringExpenses += amount;
    } else {
      row.nonRecurringExpenses += amount;
      row.nonRecurringExpensesByCategory[metadata.category] =
        (row.nonRecurringExpensesByCategory[metadata.category] || 0) + amount;
    }
  }

  for (const appointment of state.citas || []) {
    const period = containingPeriod(periods, appointment, appointment.fecha);
    if (!period) continue;
    const row = byId.get(period.id);
    row.appointmentCount += 1;
    if (appointment.estado === "realizada") row.completedAppointments += 1;
    if (appointment.estado === "no_asistio") row.missedAppointments += 1;
  }

  for (const allowance of state.apartados || []) {
    const isTithe = allowance.id === "apa_diezmo" ||
      (allowance.nombre || "").trim().toLocaleLowerCase() === "diezmo";
    for (const deduction of allowance.deducciones || []) {
      const period = containingPeriod(periods, deduction, deduction.inicio);
      if (period) byId.get(period.id).titheDeducted += Math.round(Number(deduction.monto) || 0);
    }
    for (const delivery of allowance.entregas || []) {
      const period = containingPeriod(periods, delivery, delivery.fecha);
      if (!period) continue;
      const row = byId.get(period.id);
      const amount = Math.round(Number(delivery.monto) || 0);
      if (isTithe) row.titheDelivered += amount;
      else row.savingsDelivered += amount;
    }
  }

  return historical;
}

function nextScheduleDate(schedule, date) {
  return siguienteRecurrenteOcurrencia(
    schedule.frecuencia,
    date,
    schedule.fechaInicio,
    null,
    "anclado",
    Number(schedule.intervalo) || 1
  );
}

function jumpScheduleToDate(schedule, date) {
  let next = schedule.fechaInicio;
  const daySteps = {
    Diario: 1,
    Semanal: 7,
    Quincenal: 15
  }[schedule.frecuencia] * (Number(schedule.intervalo) || 1);
  if (daySteps && next < date) {
    const gap = daysBetween(next, date) - 1;
    const jumps = Math.floor(gap / daySteps);
    if (jumps > 0) next = agregarDiasISO(next, jumps * daySteps);
  } else if (MONTHS_PER_FREQUENCY[schedule.frecuencia] && next < date) {
    const monthsPerOccurrence = MONTHS_PER_FREQUENCY[schedule.frecuencia] *
      (Number(schedule.intervalo) || 1);
    const [anchorYear, anchorMonth, anchorDay] = next.split("-").map(Number);
    const [targetYear, targetMonth] = date.split("-").map(Number);
    const monthsElapsed = (targetYear - anchorYear) * 12 + targetMonth - anchorMonth;
    const cycles = Math.max(0, Math.floor(monthsElapsed / monthsPerOccurrence));
    next = fechaEnMes(anchorYear, anchorMonth + cycles * monthsPerOccurrence, anchorDay);
  }
  let attempts = 0;
  while (next < date && attempts < 3) {
    next = nextScheduleDate(schedule, next);
    attempts += 1;
  }
  return next;
}

function rangeIndex(ranges, date) {
  return ranges.findIndex((range) => date >= range.start && date <= range.end);
}

function paidRecurringAmounts(state, scheduleId, cutoff) {
  const values = (state.otrosGastos || [])
    .filter((expense) =>
      expense.recurrenteId === scheduleId &&
      expense.estadoPago !== "pendiente" &&
      (expense.fechaPago || expense.fechaOcurrencia || expense.fecha || "") <= cutoff
    )
    .sort((a, b) =>
      (a.fechaPago || a.fechaOcurrencia || a.fecha || "")
        .localeCompare(b.fechaPago || b.fechaOcurrencia || b.fecha || "")
    )
    .slice(-6)
    .map((expense) => Math.max(0, Number(expense.valor) || 0))
    .sort((a, b) => a - b);
  if (!values.length) return null;
  const middle = Math.floor(values.length / 2);
  return {
    minimum: values[0],
    median: values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2,
    maximum: values.at(-1)
  };
}

function attendanceAndCollectionRates(
  state,
  today,
  historicalPeriods = null,
  historyEnd = today
) {
  const finalAppointments = (state.citas || []).filter((appointment) =>
    appointment.fecha < today &&
    FINAL_APPOINTMENT_STATES.has(appointment.estado) &&
    (!historicalPeriods || historicalPeriods.some((period) =>
      appointment.fecha >= period.inicio && appointment.fecha <= period.fin
    ))
  );
  const completed = finalAppointments.filter((appointment) => appointment.estado === "realizada");
  const attendanceRate = finalAppointments.length
    ? completed.length / finalAppointments.length
    : null;
  const paymentsByAppointment = new Map();
  for (const payment of state.cobros || []) {
    if (!payment.citaId || payment.fecha > historyEnd) continue;
    paymentsByAppointment.set(
      payment.citaId,
      (paymentsByAppointment.get(payment.citaId) || 0) + (Number(payment.monto) || 0)
    );
  }
  const collectable = completed.filter((appointment) => Number(appointment.valor) > 0);
  const collectionRate = collectable.length
    ? collectable.reduce((total, appointment) => {
      const received = Math.max(
        0,
        Math.min(Number(appointment.valor), paymentsByAppointment.get(appointment.id) || 0)
      );
      return total + received;
    }, 0) / collectable.reduce((total, appointment) => total + Number(appointment.valor), 0)
    : null;
  return {
    attendanceRate,
    collectionRate,
    sampleSize: finalAppointments.length,
    collectionSampleSize: collectable.length
  };
}

export function crearCompromisosFuturos(
  state,
  ranges,
  today,
  { historicalPeriods = null, historyEnd = today } = {}
) {
  const byPeriod = ranges.map(() => ({
    recurringExpenses: [],
    pendingExpenses: [],
    appointments: []
  }));
  if (!ranges.length) {
    return {
      byPeriod,
      attendance: attendanceAndCollectionRates(
        state,
        today,
        historicalPeriods,
        historyEnd
      )
    };
  }
  const overallStart = ranges[0].start;
  const overallEnd = ranges.at(-1).end;

  for (const expense of state.otrosGastos || []) {
    if (expense.estadoPago !== "pendiente") continue;
    const due = expense.fechaProgramada || expense.fechaOcurrencia || expense.fecha;
    if (!due || due > overallEnd) continue;
    const index = due < overallStart ? 0 : rangeIndex(ranges, due);
    if (index < 0) continue;
    const metadata = expenseMetadata(state, expense);
    byPeriod[index].pendingExpenses.push({
      name: expense.nota || metadata.category,
      category: metadata.category,
      type: metadata.type,
      frequency: metadata.frequency,
      date: due,
      amount: Math.round(Number(expense.valor) || 0),
      source: expense.recurrenteId ? "recurrente_pendiente" : "gasto_pendiente",
      variable: false
    });
  }

  const recurrenceOccurrences = new Map();
  const agregarOcurrenciaProgramada = (schedule, date, index) => {
    const metadata = expenseMetadata(state, schedule);
    const history = schedule.tipoImporte === "variable"
      ? paidRecurringAmounts(state, schedule.id, historyEnd)
      : 0;
    const fallbackAmount = Math.max(0, Number(schedule.valor) || 0);
    const amount = Math.round(history?.median ?? fallbackAmount);
    const key = `${schedule.id}:${date}`;
    if (recurrenceOccurrences.has(key)) return;
    recurrenceOccurrences.set(key, true);
    byPeriod[index].recurringExpenses.push({
      name: schedule.nombre || metadata.category,
      category: metadata.category,
      type: metadata.type,
      frequency: metadata.frequency,
      scheduleFrequency: schedule.frecuencia,
      date,
      amount,
      minimumAmount: Math.round(history?.minimum ?? fallbackAmount),
      maximumAmount: Math.round(history?.maximum ?? fallbackAmount),
      source: "programacion_recurrente",
      variable: schedule.tipoImporte === "variable"
    });
  };
  for (const schedule of state.gastosRecurrentes || []) {
    if (schedule.estado !== "activa" || !schedule.fechaInicio || schedule.fechaInicio > overallEnd) continue;
    const processed = new Set((schedule.ocurrencias || []).map((occurrence) => occurrence.fecha));
    if (schedule.periodoId) {
      const period = (state.periodosFinancieros || []).find((item) => item.id === schedule.periodoId);
      if (!period) throw new Error(`No existe el período de la programación ${schedule.nombre}.`);
      if (period.estado === "cerrado") continue;
      const dates = generarFechasGastoEnRango({
        inicio: schedule.fechaInicio,
        fin: schedule.fechaFin,
        frecuencia: schedule.frecuencia,
        intervalo: schedule.intervalo,
        maxOcurrencias: 366
      });
      if (!dates) throw new Error(`El rango de la programación ${schedule.nombre} no es válido.`);
      for (const date of dates) {
        if (date < overallStart || date > overallEnd || processed.has(date)) continue;
        const index = rangeIndex(ranges, date);
        if (index >= 0) agregarOcurrenciaProgramada(schedule, date, index);
      }
      continue;
    }

    const scheduleProcessed = [...processed].sort();
    let date = scheduleProcessed.length
      ? nextScheduleDate(schedule, scheduleProcessed.at(-1))
      : jumpScheduleToDate(schedule, overallStart);
    let count = 0;
    while (
      date &&
      date <= overallEnd &&
      (!schedule.fechaFin || date <= schedule.fechaFin) &&
      count < 1000
    ) {
      count += 1;
      if (date >= overallStart && !processed.has(date)) {
        const index = rangeIndex(ranges, date);
        if (index >= 0) agregarOcurrenciaProgramada(schedule, date, index);
      }
      date = nextScheduleDate(schedule, date);
    }
  }

  const attendance = attendanceAndCollectionRates(
    state,
    today,
    historicalPeriods,
    historyEnd
  );
  const patientsById = new Map((state.pacientes || []).map((patient) => [patient.id, patient]));
  const servicesById = new Map((state.servicios || []).map((service) => [service.id, service]));
  const receivedByAppointment = new Map();
  for (const payment of state.cobros || []) {
    if (payment.citaId) {
      receivedByAppointment.set(
        payment.citaId,
        (receivedByAppointment.get(payment.citaId) || 0) + (Number(payment.monto) || 0)
      );
    }
  }
  for (const appointment of state.citas || []) {
    if (
      appointment.fecha < overallStart ||
      appointment.fecha > overallEnd ||
      appointment.fecha < today ||
      !ACTIVE_APPOINTMENT_STATES.has(appointment.estado)
    ) continue;
    const index = rangeIndex(ranges, appointment.fecha);
    if (index < 0) continue;
    const amount = Math.max(
      0,
      (Number(appointment.valor) || 0) - (receivedByAppointment.get(appointment.id) || 0)
    );
    if (!amount) continue;
    const patient = patientsById.get(appointment.pacienteId);
    const serviceSummary = (appointment.servicioIds || [])
      .map((serviceId) => servicesById.get(serviceId)?.nombre || "Servicio eliminado")
      .join(" · ");
    byPeriod[index].appointments.push({
      id: appointment.id,
      date: appointment.fecha,
      start: appointment.inicio || "",
      personName: patient?.nombre || "Cliente",
      serviceSummary: serviceSummary || "Sin servicio",
      status: appointment.estado,
      outstanding: Math.round(amount),
      expectedCollection: Number.isFinite(attendance.attendanceRate) &&
        Number.isFinite(attendance.collectionRate)
        ? Math.round(amount * attendance.attendanceRate * attendance.collectionRate)
        : null
    });
  }
  return { byPeriod, attendance };
}
