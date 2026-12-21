import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { inicioServidor } from "../../../backend/src/server.js";
import { validarEntornoQa } from "../helpers/database-safety.js";

const databaseUrl = process.env.DATABASE_URL ||
  "postgresql:///fisioclara_local_development?host=/var/run/postgresql";
validarEntornoQa(databaseUrl, process.env.DATABASE_MIGRATIONS_URL || databaseUrl);

const app = await inicioServidor({
  host: "127.0.0.1",
  port: 4186,
  databaseUrl,
  migrationDatabaseUrl: process.env.DATABASE_MIGRATIONS_URL || databaseUrl,
  schema: `qa_sustained_${randomUUID().replaceAll("-", "")}`,
  dropSchemaOnClose: true,
  authRequired: false,
  httpsKeyFile: "",
  httpsCertFile: ""
});

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

try {
  const batches = 10;
  const batchSize = 25;
  const durations = [];
  let failures = 0;

  for (let batch = 0; batch < batches; batch += 1) {
    await Promise.all(Array.from({ length: batchSize }, async () => {
      const started = performance.now();
      try {
        const response = await fetch(`${app.url}/api/health`);
        if (!response.ok) failures += 1;
      } catch {
        failures += 1;
      } finally {
        durations.push(performance.now() - started);
      }
    }));
    await wait(100);
  }

  durations.sort((a, b) => a - b);
  const p95 = durations[Math.floor(durations.length * 0.95) - 1];
  const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  const report = {
    type: "local-sustained-load",
    requests: batches * batchSize,
    batches,
    batchSize,
    failures,
    averageMs: Number(average.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    thresholdP95Ms: 750,
    passed: failures === 0 && p95 < 750
  };
  await mkdir("tests/qa-suite/reports", { recursive: true });
  await writeFile(
    "tests/qa-suite/reports/sustained-performance.json",
    JSON.stringify(report, null, 2)
  );
  console.log(JSON.stringify(report));
  if (!report.passed) process.exitCode = 1;
} finally {
  await app.close();
}
