import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const esquemaDirectorio = path.join(__dirname, "../schema");
export const esquemaModules = [
  "00_core.sql",
  "10_appointments.sql",
  "20_payments_expenses.sql",
  "30_savings_audit.sql",
  "40_auth.sql"
];

/**
 * Lee y concatena los módulos SQL base del esquema en su orden de dependencias.
 * @returns {Promise<string>} Script SQL completo para inicializar un esquema vacío.
 * @throws {Error} Si falta alguno de los archivos en `database/schema/`.
 */
export async function cargarEsquemaSql() {
  const modules = await Promise.all(
    esquemaModules.map((nombre) => fs.readFile(path.join(esquemaDirectorio, nombre), "utf8"))
  );
  return modules.join("\n");
}
