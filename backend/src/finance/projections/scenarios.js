import { agregarDiasISO } from "../calendar.js";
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

function allocateRuleByCycle(rule, range, dailyBases) {
  const groups = new Map();
  for (let day = 0; day < range.days; day += 1) {
    const date = agregarDiasISO(range.start, day);
    const configuration = configurationAt(rule, date);
    if (!ruleIsActive(rule, configuration, date)) continue;
    const frequency = configuration.frecuencia || rule.frecuencia || "Mensual";
    const naturalCycle = getCycle(frequency, date, range);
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
  const allocation = allocateRuleByCycle(rule, range, daily.profitBeforeTithe);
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

function sumCommitments(items, variableMultiplier) {
  return items.reduce((sum, item) => {
    const multiplier = item.variable ? variableMultiplier : 1;
    return sum + Math.round(item.amount * multiplier);
  }, 0);
}

function addByCategory(target, items, multiplier = 1) {
  for (const item of items) {
    target[item.category] = (target[item.category] || 0) + Math.round(item.amount * multiplier);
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
  variableMultiplier
}) {
  const recurringExpenses = sumCommitments(recurringItems, variableMultiplier);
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
  addByCategory(expensesByCategory, recurringItems, variableMultiplier);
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
    addBreakdown(item, Math.round(item.amount * (item.variable ? variableMultiplier : 1)))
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
      grossIncome: gross.minimum,
      refunds: refunds.maximum,
      nonRecurringExpense: expenses.maximum,
      recurringItems: index.recurringExpenses,
      pendingItems: index.pendingExpenses,
      categoryModels,
      offset,
      variableMultiplier: 1.25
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
      variableMultiplier: 1
    }),
    favorable: createScenario({
      state,
      range,
      grossIncome: gross.maximum,
      refunds: refunds.minimum,
      nonRecurringExpense: expenses.minimum,
      recurringItems: index.recurringExpenses,
      pendingItems: index.pendingExpenses,
      categoryModels,
      offset,
      variableMultiplier: 0.8
    })
  };
}

export function crearRangoFechas(fechaBase, days, horizon) {
  return Array.from({ length: horizon }, (_, index) => {
    const start = agregarDiasISO(fechaBase, 1 + index * days);
    return {
      start,
      end: agregarDiasISO(start, days - 1),
      days
    };
  });
}
