const HALF_LIFE_PERIODS = 3;
const MAX_BACKTEST_ORIGINS = 5;

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const center = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[center] : (sorted[center - 1] + sorted[center]) / 2;
}

function fitRobustTrend(values) {
  const center = median(values);
  const mad = median(values.map((value) => Math.abs(value - center)));
  const scale = Math.max(mad * 1.4826, Math.abs(center) * 0.05, 100);
  const winsorLimit = scale * 2.5;
  const adjusted = values.map((value) =>
    Math.max(center - winsorLimit, Math.min(center + winsorLimit, value))
  );
  const count = adjusted.length;
  const weights = adjusted.map((_, index) =>
    0.5 ** ((count - index - 1) / HALF_LIFE_PERIODS)
  );
  const recentLevel = adjusted.reduce((sum, value, index) => sum + value * weights[index], 0) /
    weights.reduce((sum, weight) => sum + weight, 0);

  const slopes = [];
  for (let first = 0; first < count - 1; first += 1) {
    for (let last = first + 1; last < count; last += 1) {
      slopes.push((adjusted[last] - adjusted[first]) / (last - first));
    }
  }
  const slope = median(slopes);
  const intercept = median(adjusted.map((value, index) => value - slope * index));
  const residuals = adjusted.map((value, index) => value - (intercept + slope * index));
  const trendNoise = Math.max(
    median(residuals.map((residual) => Math.abs(residual - median(residuals)))) * 1.4826,
    Math.abs(center) * 0.03,
    100
  );
  const trendSignal = Math.abs(slope) * Math.max(1, count - 1);
  const trendReliability = count < 3
    ? 0
    : Math.min(1, trendSignal / (trendSignal + trendNoise)) * Math.min(1, (count - 1) / 3);

  return {
    center,
    scale,
    recentLevel,
    trendLevel: intercept + slope * (count - 1),
    slope,
    trendReliability
  };
}

function dampedTrendSum(horizon) {
  const damping = 0.65;
  return (1 - damping ** horizon) / (1 - damping);
}

function predictDaily(model, horizon) {
  const startingLevel = model.recentLevel +
    (model.trendLevel - model.recentLevel) * model.trendReliability * 0.5;
  return Math.max(
    0,
    startingLevel + model.slope * model.trendReliability * dampedTrendSum(horizon)
  );
}

function buildBacktestErrors(values, maxHorizon) {
  const errors = Array.from({ length: maxHorizon }, () => []);
  const firstOrigin = Math.max(3, values.length - MAX_BACKTEST_ORIGINS);
  for (let origin = firstOrigin; origin < values.length; origin += 1) {
    const model = fitRobustTrend(values.slice(0, origin));
    const testHorizon = Math.min(maxHorizon, values.length - origin);
    for (let horizon = 1; horizon <= testHorizon; horizon += 1) {
      errors[horizon - 1].push(
        Math.abs(values[origin + horizon - 1] - predictDaily(model, horizon))
      );
    }
  }
  return errors;
}

function conformalQuantile(values, coverage = 0.8) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((sorted.length + 1) * coverage) - 1);
  return sorted[index];
}

export function pronosticarSerie(values, horizon, periodDays) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new RangeError("Se necesita al menos una observación histórica para pronosticar.");
  }
  if (!Number.isSafeInteger(horizon) || horizon < 1 || horizon > 6) {
    throw new RangeError("El horizonte debe estar entre 1 y 6 períodos.");
  }
  if (!Number.isFinite(periodDays) || periodDays < 1) {
    throw new RangeError("La duración del período debe ser un número positivo de días.");
  }
  const observations = values.map((value) => Math.max(0, Number(value) || 0));
  const model = fitRobustTrend(observations);
  const backtestErrors = buildBacktestErrors(observations, horizon);
  const oneStepErrors = backtestErrors[0];
  const average = observations.reduce((sum, value) => sum + Math.abs(value), 0) /
    Math.max(1, observations.length);
  const meanAbsoluteError = oneStepErrors.length
    ? oneStepErrors.reduce((sum, error) => sum + error, 0) / oneStepErrors.length
    : model.scale;
  const relativeError = meanAbsoluteError / Math.max(average, 100);
  const forecasts = Array.from({ length: horizon }, (_, index) => {
    const offset = index + 1;
    const value = Math.round(predictDaily(model, offset) * periodDays);
    const horizonErrors = backtestErrors[index];
    const errorDaily = horizonErrors.length
      ? conformalQuantile(horizonErrors)
      : conformalQuantile(oneStepErrors) * Math.sqrt(offset) || model.scale * 1.28 * Math.sqrt(offset);
    const margin = Math.max(
      Math.round(errorDaily * periodDays),
      Math.round(Math.abs(value) * (observations.length < 3 ? 0.25 : 0.08)),
      1000
    );
    return {
      value,
      minimum: Math.max(0, value - margin),
      maximum: Math.min(Number.MAX_SAFE_INTEGER, value + margin)
    };
  });

  return {
    forecasts,
    validationCount: oneStepErrors.length,
    relativeError,
    slopePerDay: model.slope,
    trendReliability: model.trendReliability,
    scalePerDay: model.scale
  };
}

export function nivelConfiabilidad(periodCount, relativeError) {
  const levels = ["Muy baja", "Baja", "Media", "Alta"];
  let index = periodCount < 3 ? 0 : periodCount < 5 ? 1 : periodCount < 8 ? 2 : 3;
  if (relativeError > 0.6) index = Math.max(0, index - 1);
  return levels[index];
}

export function medianaHistorica(values) {
  return median(values);
}
