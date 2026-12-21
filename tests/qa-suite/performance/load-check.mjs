import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
validarEntornoQa(databaseUrl, process.env.DATABASE_MIGRATIONS_URL || databaseUrl);
const app = await inicioServidor({
  host: "127.0.0.1",
  port: 4185,
  databaseUrl,
  migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
  schema: `qa_load_${randomUUID().replaceAll("-", "")}`,
  dropSchemaOnClose: true,
  authRequired: false,
  httpsKeyFile: "",
  httpsCertFile: ""
});

try {
  const requests = 100;
  const durations = [];
  await Promise.all(Array.from({ length: requests }, async () => {
    const started = performance.now();
    const response = await fetch(`${app.url}/api/health`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    durations.push(performance.now() - started);
  }));
  durations.sort((a, b) => a - b);
  const p95 = durations[Math.floor(durations.length * 0.95) - 1];
  const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  const report = {
    type: "local-load",
    requests,
    concurrent: requests,
    averageMs: Number(average.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    thresholdP95Ms: 500,
    passed: p95 < 500
  };
  await mkdir("tests/qa-suite/reports", { recursive: true });
  await writeFile("tests/qa-suite/reports/performance.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
  if (!report.passed) process.exitCode = 1;
} finally {
  await app.close();
}
