import { spawn } from "node:child_process";

const steps = [
  ["1. Preparar entorno", "npm run qa:guard"],
  ["2. Crear build", "npm run build"],
  ["3. Revisar unitarias", "npm run qa:unit"],
  ["4. Revisar integración", "npm run qa:integration"],
  ["5. Revisar seguridad", "npm run qa:security"],
  ["6. Abrir demostración visual", "npm run qa:demo"]
];

console.log("\nFisioClara - demostración completa\n");
for (const [label, command] of steps) {
  console.log(`\n${label}`);
  console.log(`> ${command}`);
  await new Promise((resolve, reject) => {
    const child = spawn(command, {
      shell: true,
      stdio: "inherit",
      env: {
        ...process.env,
        HTTP_PROXY: "",
        HTTPS_PROXY: "",
        ALL_PROXY: "",
        NO_PROXY: "127.0.0.1,localhost",
        NODE_USE_ENV_PROXY: "0"
      }
    });
    child.on("exit", (code) => code === 0 ? resolve() : reject(
      new Error(`Paso fallido: ${label}`)
    ));
  });
}

