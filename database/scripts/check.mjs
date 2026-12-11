import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const baseDatosRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function buscarJavaScriptFiles(directorio) {
  const entries = await fs.readdir(directorio, { withFileTypes: true });
  const files = [];
  for (const entrada of entries) {
    const destino = path.join(directorio, entrada.name);
    if (entrada.isDirectory()) files.push(...await buscarJavaScriptFiles(destino));
    else if (destino.endsWith(".js") || destino.endsWith(".mjs")) files.push(destino);
  }
  return files;
}

for (const archivo of await buscarJavaScriptFiles(path.join(baseDatosRoot, "src"))) {
  execFileSync(process.execPath, ["--check", archivo], { stdio: "pipe" });
}

console.log("Database check OK: módulos de src/ verificados.");
