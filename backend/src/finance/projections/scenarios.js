import {
  agregarDiasISO,
  agregarMesesClamped,
  PERIODO_FRECUENCIA_POR_OPCION,
  siguienteRecurrenteOcurrencia
} from "../calendar.js";
import {
  calcularMontoDiezmo,
  obtenerDiezmoConfiguracion,
  primeroDiezmoIntervalo
} from "../tithe-config.js";

function isTithe(rule) {
  return rule.id === "apa_diezmo" ||
    (rule.nombre || "").trim().toLocaleLowerCase() === "diezmo";
}

function configurationAt(rule, date) {
  return obtenerDiezmoConfiguracion(rule, date);
}

function ruleIsActive(rule, configuration, date) {
  const state = configuration.estado ?? rule.estado;
  const start = configuration.fechaInicio ||
    configuration.primeraAplicacion ||
    rule.fechaInicio ||
    rule.primeraAplicacion;
  const end = configuration.fechaFin || rule.fechaFin;
  return (state === undefined || state === "activa") &&
    (!start || date >= start) &&
    (!end || date <= end);
}

function getCycle(frequency, date, range) {
  if (!frequency) return { start: range.start, end: range.end };
  return primeroDiezmoIntervalo(frequency || "Mensual", date);
}

function allocateRuleByCycle(rule, range, dailyBases, frequencyOverride = null) {
  const groups = new Map();
  for (let day = 0; day < range.days; day += 1) {
    const date = agregarDiasISO(range.start, day);
    const configuration = configurationAt(rule, date);
    if (!ruleIsActive(rule, configuration, date)) continue;
    const frequency = frequencyOverride || configuration.frecuencia || rule.frecuencia || "Mensual";
    const naturalCycle = frequencyOverride
      ? { start: range.start, end: range.end }
      : getCycle(frequency, date, range);
    const naturalConfiguration = configurationAt(rule, naturalCycle.end);
    const ruleEnd = naturalConfiguration.fechaFin || rule.fechaFin;
    const cycle = {
      ...naturalCycle,
      end: ruleEnd && ruleEnd < naturalCycle.end ? ruleEnd : naturalCycle.end
    };
    if (cycle.end < range.start || cycle.end > range.end) continue;
    const cycleConfiguration = configurationAt(rule, cycle.end);
    if (!ruleIsActive(rule, cycleConfiguration, cycle.end)) continue;
    const key = naturalCycle.start;
    const group = groups.get(key) || {
      configuration: cycleConfiguration,
      cycle,
      bases: 0,
      days: []
    };
    group.bases += dailyBases[day] || 0;
    group.days.push(day);
    groups.set(key, group);
  }

  const dailyAllocations = Array.from({ length: range.days }, () => 0);
  const cycles = [];
  for (const [key, group] of groups) {
    const activeStart = group.configuration.fechaInicio ||
      group.configuration.primeraAplicacion ||
      rule.fechaInicio ||
      rule.primeraAplicacion ||
      group.cycle.start;
    const activeEnd = group.configuration.fechaFin || rule.fechaFin || group.cycle.end;
    const cycleActiveStart = activeStart > group.cycle.start ? activeStart : group.cycle.start;
    const cycleActiveEnd = activeEnd < group.cycle.end ? activeEnd : group.cycle.end;
    const activeCycleDays = Math.max(1,
      Math.round((Date.parse(`${cycleActiveEnd}T00:00:00Z`) -
        Date.parse(`${cycleActiveStart}T00:00:00Z`)) / 86_400_000) + 1
    );
    const base = group.bases * activeCycleDays / group.days.length;
    const amount = calcularMontoDiezmo(
      base,
      group.configuration.tipo || rule.tipo,
      group.configuration.valor ?? rule.valor
    );
    if (amount <= 0) continue;
    const perDay = amount / group.days.length;
    group.days.forEach((day) => {
      dailyAllocations[day] += perDay;
    });
    cycles.push({ key, amount });
  }
  return {
    amount: Math.round(cycles.reduce((sum, cycle) => sum + cycle.amount, 0)),
    dailyAllocations,
    cycles
  };
}

function financialDailyBases(income, expenses, days) {
  const incomePerDay = income / days;
  const expensesPerDay = expenses / days;
  return {
    income: Array.from({ length: days }, () => incomePerDay),
    profitBeforeTithe: Array.from({ length: days }, () => incomePerDay - expensesPerDay)
  };
}

function projectTithe(state, range, income, expenses) {
  const rule = (state.apartados || []).find(isTithe);
  if (!rule) return { amount: 0, dailyAllocations: Array.from({ length: range.days }, () => 0) };
  const daily = financialDailyBases(income, expenses, range.days);
  const allocation = allocateRuleByCycle(
    rule,
    range,
    daily.profitBeforeTithe,
    PERIODO_FRECUENCIA_POR_OPCION[range.option] || null
  );
  return { amount: allocation.amount, dailyAllocations: allocation.dailyAllocations };
}

function projectSavings(state, range, income, expenses, titheDaily) {
  const rules = (state.apartados || []).filter((rule) => !isTithe(rule));
  const daily = financialDailyBases(income, expenses, range.days);
  const allocations = rules.map((rule) => {
    const configuration = configurationAt(rule, range.end);
    const baseCode = configuration.base || rule.base || "a";
    const bases = daily.income.map((value, index) => {
      const date = agregarDiasISO(range.start, index);
      const dailyConfiguration = configurationAt(rule, date);
      const dailyBaseCode = dailyConfiguration.base || rule.base || "a";
      const beforeTithe = daily.profitBeforeTithe[index];
      const afterTithe = beforeTithe - (titheDaily[index] || 0);
      if (dailyBaseCode === "d") return Math.max(0, afterTithe);
      if (dailyBaseCode === "b" || dailyBaseCode === "c") return Math.max(0, beforeTithe);
      return Math.max(0, value);
    });
    const allocation = allocateRuleByCycle(rule, range, bases);
    return {
      id: rule.id,
      name: rule.nombre || "Apartado",
      destination: rule.destino || "",
      amount: allocation.amount,
      frequency: configuration.frecuencia || rule.frecuencia || "Mensual",
      type: configuration.tipo || rule.tipo || "fijo",
      base: baseCode
    };
  }).filter((rule) => rule.amount > 0);
  return {
    amount: allocations.reduce((sum, rule) => sum + rule.amount, 0),
    allocations
  };
}

function commitmentAmount(item, variableStrategy) {
  if (!item.variable) return item.amount;
  if (variableStrategy === "high") return item.maximumAmount ?? item.amount;
  if (variableStrategy === "low") return item.minimumAmount ?? item.amount;
  return item.amount;
}

function sumCommitments(items, variableStrategy) {
  return items.reduce((sum, item) => {
    return sum + Math.round(commitmentAmount(item, variableStrategy));
  }, 0);
}

function addByCategory(target, items, variableStrategy = "base") {
  for (const item of items) {
    target[item.category] = (target[item.category] || 0) +
      Math.round(commitmentAmount(item, variableStrategy));
  }
}

function estimateExpenseCategories(categoryModels, offset, expectedTotal) {
  const raw = categoryModels.map((entry) => ({
    ...entry,
    amount: entry.forecasts[offset].value
  }));
  const sum = raw.reduce((total, entry) => total + entry.amount, 0);
  if (!raw.length || sum <= 0) {
    return expectedTotal > 0
      ? [{
        category: "Otros gastos",
        type: "Sin clasificar",
        frequency: "Ocasional",
        amount: expectedTotal
      }]
      : [];
  }
  const scale = expectedTotal / sum;
  const estimates = raw.map((entry) => ({
    ...entry,
    amount: Math.round(entry.amount * scale)
  }));
  estimates[0].amount += expectedTotal -
    estimates.reduce((total, entry) => total + entry.amount, 0);
  return estimates;
}

function createScenario({
  state,
  range,
  grossIncome,
  refunds,
  nonRecurringExpense,
  recurringItems,
  pendingItems,
  categoryModels,
  offset,
  variableStrategy
}) {
  const recurringExpenses = sumCommitments(recurringItems, variableStrategy);
  const pendingExpenses = sumCommitments(pendingItems, 1);
  const expenses = nonRecurringExpense + recurringExpenses + pendingExpenses;
  const income = grossIncome - refunds;
  const operatingBalance = income - expenses;
  const tithe = projectTithe(state, range, income, expenses);
  const savings = projectSavings(
    state,
    range,
    income,
    expenses,
    tithe.dailyAllocations
  );
  const categories = estimateExpenseCategories(
    categoryModels,
    offset,
    nonRecurringExpense
  );
  const expensesByCategory = Object.fromEntries(
    categories.map((item) => [item.category, item.amount])
  );
  addByCategory(expensesByCategory, recurringItems, variableStrategy);
  addByCategory(expensesByCategory, pendingItems, 1);
  const expensesByType = {};
  const expensesByFrequency = {};
  const addBreakdown = (item, amount) => {
    const type = item.type || "Sin clasificar";
    const frequency = item.frequency || "Ocasional";
    expensesByType[type] = (expensesByType[type] || 0) + amount;
    expensesByFrequency[frequency] = (expensesByFrequency[frequency] || 0) + amount;
  };
  categories.forEach((item) => addBreakdown(item, item.amount));
  recurringItems.forEach((item) =>
    addBreakdown(item, Math.round(commitmentAmount(item, variableStrategy)))
  );
  pendingItems.forEach((item) => addBreakdown(item, item.amount));

  return {
    grossIncome,
    refunds,
    income,
    expenses,
    expensesNonRecurring: nonRecurringExpense,
    expensesRecurring: recurringExpenses,
    expensesPending: pendingExpenses,
    expensesByCategory: Object.entries(expensesByCategory).map(([category, amount]) => {
      const metadata = categories.find((item) => item.category === category) ||
        [...recurringItems, ...pendingItems].find((item) => item.category === category);
      return {
        category,
        amount,
        type: metadata?.type || "Sin clasificar",
        frequency: metadata?.frequency || "Ocasional"
      };
    }),
    expensesByType: Object.entries(expensesByType).map(([type, amount]) => ({ type, amount })),
    expensesByFrequency: Object.entries(expensesByFrequency).map(([frequency, amount]) => ({
      frequency,
      amount
    })),
    operatingBalance,
    tithe: tithe.amount,
    balanceAfterTithe: operatingBalance - tithe.amount,
    savings: savings.amount,
    savingsAllocations: savings.allocations,
    disposableBalance: operatingBalance - tithe.amount - savings.amount
  };
}

export function crearEscenariosPeriodo({
  state,
  range,
  offset,
  grossForecast,
  refundsForecast,
  nonRecurringForecast,
  categoryModels,
  commitments
}) {
  const index = commitments.byPeriod[offset];
  const gross = grossForecast.forecasts[offset];
  const refunds = refundsForecast.forecasts[offset];
  const expenses = nonRecurringForecast.forecasts[offset];
  return {
    prudente: createScenario({
      state,
      range,
      grossIncome: gross.minimum ?? gross.value,
      refunds: refunds.maximum ?? refunds.value,
      nonRecurringExpense: expenses.maximum ?? expenses.value,
      recurringItems: index.recurringExpenses,
      pendingItems: index.pendingExpenses,
      categoryModels,
      offset,
      variableStrategy: "high"
    }),
    base: createScenario({
      state,
      range,
      grossIncome: gross.value,
      refunds: refunds.value,
      nonRecurringExpense: expenses.value,
      recurringItems: index.recurringExpenses,
      pendingItems: index.pendingExpenses,
      categoryModels,
      offset,
      variableStrategy: "base"
    }),
    favorable: createScenario({
      state,
      range,
      grossIncome: gross.maximum ?? gross.value,
      refunds: refunds.minimum ?? refunds.value,
      nonRecurringExpense: expenses.minimum ?? expenses.value,
      recurringItems: index.recurringExpenses,
      pendingItems: index.pendingExpenses,
      categoryModels,
      offset,
      variableStrategy: "low"
    })
  };
}

const FREQUENCY_BY_OPTION = {
  "1d": "Diario",
  "7d": "Semanal",
  "15d": "Quincenal",
  "1m": "Mensual",
  "3m": "Trimestral",
  "6m": "Semestral",
  "1y": "Anual"
};
const MONTHS_BY_OPTION = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 };

function daysBetween(start, end) {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000
  ) + 1;
}

function dateParts(date) {
  return date.split("-").map(Number);
}

function naturalCalendarRange(option, start, weekStartDay = 1) {
  const [year, month, day] = dateParts(start);
  let end;
  if (option === "1d") {
    end = start;
  } else if (option === "7d") {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const firstWeekday = Number.isInteger(weekStartDay) && weekStartDay >= 0 && weekStartDay <= 6
      ? weekStartDay
      : 1;
    const rangeStart = agregarDiasISO(start, -((weekday - firstWeekday + 7) % 7));
    end = agregarDiasISO(rangeStart, 6);
    start = rangeStart;
  } else if (option === "15d") {
    if (day === 1) end = `${year}-${String(month).padStart(2, "0")}-15`;
    else if (day === 16) {
      const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
      end = agregarDiasISO(agregarMesesClamped(monthStart, 1), -1);
    }
    else return null;
  } else if (MONTHS_BY_OPTION[option]) {
    const months = MONTHS_BY_OPTION[option];
    if (day !== 1 || (month - 1) % months !== 0) return null;
    end = agregarDiasISO(agregarMesesClamped(start, months), -1);
  } else {
    return null;
  }
  return { start, end, days: daysBetween(start, end) };
}

function anchoredNextStart(start, reference) {
  const frequency = FREQUENCY_BY_OPTION[reference.option];
  if (!frequency) return null;
  return siguienteRecurrenteOcurrencia(
    frequency,
    start,
    reference.anchor || reference.start,
    null,
    "anclado",
    Number(reference.interval) || 1
  );
}

function matchesAnchoredRange(reference) {
  const nextStart = anchoredNextStart(reference.start, reference);
  return nextStart && agregarDiasISO(nextStart, -1) === reference.end;
}

function validDateRange(range) {
  return range && range.start && range.end && range.start <= range.end;
}

export function crearRangoFechas(reference, days, horizon, options = {}) {
  const anchor = typeof reference === "string"
    ? { start: reference, end: reference, option: null, mode: "rango" }
    : reference;
  const rangeDays = daysBetween(anchor.start, anchor.end);
  const defaultDays = anchor.start === anchor.end
    ? Math.max(1, Number(days) || rangeDays)
    : Math.max(1, rangeDays);
  const naturalRange = naturalCalendarRange(
    anchor.option,
    anchor.start,
    anchor.weekStartDay
  );
  const usesCalendar = anchor.mode === "calendario" ||
    (anchor.mode === "rango" && naturalRange?.start === anchor.start && naturalRange.end === anchor.end);
  const cadenceReference = anchor.mode === "rango"
    ? { ...anchor, anchor: anchor.start }
    : anchor;
  const usesAnchored = (anchor.mode === "anclado" && matchesAnchoredRange(anchor)) ||
    (anchor.mode === "rango" && matchesAnchoredRange(cadenceReference));
  const rangeOptions = {
    ...anchor,
    ...options,
    anchor: anchor.mode === "rango" ? anchor.start : anchor.anchor || anchor.start
  };
  const ranges = [];
  let previous = { start: anchor.start, end: anchor.end };

  for (let index = 0; index < horizon; index += 1) {
    let next;
    if (usesCalendar) {
      const start = agregarDiasISO(previous.end, 1);
      next = naturalCalendarRange(anchor.option, start, anchor.weekStartDay);
      if (anchor.option === "15d" && !next) {
        const [year, month, day] = dateParts(start);
        const end = day === 16
          ? agregarDiasISO(
            agregarMesesClamped(`${year}-${String(month).padStart(2, "0")}-01`, 1),
            -1
          )
          : `${year}-${String(month).padStart(2, "0")}-15`;
        next = { start, end, days: daysBetween(start, end) };
      }
    } else if (usesAnchored) {
      const start = anchoredNextStart(previous.start, rangeOptions);
      const nextBoundary = start && anchoredNextStart(start, rangeOptions);
      if (start && nextBoundary) {
        const end = agregarDiasISO(nextBoundary, -1);
        next = { start, end, days: daysBetween(start, end) };
      }
    }

    if (!validDateRange(next)) {
      const start = agregarDiasISO(previous.end, 1);
      next = {
        start,
        end: agregarDiasISO(start, defaultDays - 1),
        days: defaultDays
      };
    }
    ranges.push(next);
    previous = next;
  }
  return ranges;
}
