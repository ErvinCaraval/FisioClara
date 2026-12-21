import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
validarEntornoQa(databaseUrl, process.env.DATABASE_MIGRATIONS_URL || databaseUrl);

const durationMs = Math.max(1000, Number(process.env.QA_LONG_LOAD_MS || 60000));
const intervalMs = Math.max(10, Number(process.env.QA_LONG_LOAD_INTERVAL_MS || 100));
const app = await inicioServidor({
  host: "127.0.0.1",
  port: 4187,
  databaseUrl,
  migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
  schema: `qa_long_${randomUUID().replaceAll("-", "")}`,
  dropSchemaOnClose: true,
  authRequired: false,
  httpsKeyFile: "",
  httpsCertFile: ""
});

try {
  const started = performance.now();
  const durations = [];
  let failures = 0;
  let requests = 0;

  while (performance.now() - started < durationMs) {
    const requestStarted = performance.now();
    try {
      const response = await fetch(`${app.url}/api/health`);
      if (!response.ok) failures += 1;
    } catch {
      failures += 1;
    }
    durations.push(performance.now() - requestStarted);
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  durations.sort((a, b) => a - b);
  const p95 = durations[Math.floor(durations.length * 0.95) - 1] || 0;
  const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  const report = {
    type: "local-long-load",
    durationMs,
    intervalMs,
    requests,
    failures,
    averageMs: Number(average.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    thresholdP95Ms: 1000,
    passed: failures === 0 && p95 < 1000
  };
  await mkdir("tests/qa-suite/reports", { recursive: true });
  await writeFile("tests/qa-suite/reports/long-performance.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
  if (!report.passed) process.exitCode = 1;
} finally {
  await app.close();
}
