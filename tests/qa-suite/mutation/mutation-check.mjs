import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourceUrl = new URL("../../../backend/src/finance/calendar.js", import.meta.url);
const source = await readFile(sourceUrl, "utf8");

const mutants = [
  {
    name: "rango inclusivo pierde límite inicial",
    original: "return fechaISO >= inicioISO && fechaISO <= finISO;",
    mutated: "return fechaISO > inicioISO && fechaISO <= finISO;",
    oracle(module) {
      assert.equal(module.enRango("2026-01-01", "2026-01-01", "2026-01-31"), true);
    }
  },
  {
    name: "rango inclusivo pierde límite final",
    original: "return fechaISO >= inicioISO && fechaISO <= finISO;",
    mutated: "return fechaISO >= inicioISO && fechaISO < finISO;",
    oracle(module) {
      assert.equal(module.enRango("2026-01-31", "2026-01-01", "2026-01-31"), true);
    }
  },
  {
    name: "mes usa siempre treinta días",
    original: "const maxDia = fechaFinMes.getUTCDate();",
    mutated: "const maxDia = 30;",
    oracle(module) {
      assert.equal(module.agregarMesesClamped("2025-01-31", 1), "2025-02-28");
    }
  }
];

async function loadMutant(mutant) {
  if (!source.includes(mutant.original)) {
    throw new Error(`Patrón mutante no encontrado: ${mutant.name}`);
  }
  const mutated = source.replace(mutant.original, mutant.mutated);
  return import(`data:text/javascript;base64,${Buffer.from(mutated).toString("base64")}#${encodeURIComponent(mutant.name)}`);
}

async function loadOriginal() {
  return import(sourceUrl.href);
}

const original = await loadOriginal();
let killed = 0;
for (const mutant of mutants) {
  let originalPassed = false;
  let mutantPassed = false;
  try {
    mutant.oracle(original);
    originalPassed = true;
  } catch {}
  if (originalPassed) {
    try {
      const mutatedModule = await loadMutant(mutant);
      mutant.oracle(mutatedModule);
      mutantPassed = true;
    } catch {
      mutantPassed = false;
    }
  }
  if (!mutantPassed) killed += 1;
}

const report = {
  type: "mutation-real-source",
  mutants: mutants.length,
  killed,
  survived: mutants.length - killed,
  passed: killed === mutants.length
};
console.log(JSON.stringify(report));
if (!report.passed) process.exitCode = 1;
