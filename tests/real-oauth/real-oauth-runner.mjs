import playwright from "../../frontend/node_modules/@playwright/test/index.js";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { access } from "node:fs/promises";

const { chromium } = playwright;

const baseUrl = (process.env.FISIOCLARA_REAL_BASE_URL ||
  "https://fisioclara-api.vercel.app").replace(/\/$/, "");
const ervinEmail = process.env.FISIOCLARA_REAL_ADMIN_EMAIL ||
  "ervin.caravali@correounivalle.edu.co";
const dianaEmail = process.env.FISIOCLARA_REAL_USER_EMAIL ||
  "dianaibarra1003@gmail.com";

function tabId() {
  return "real-" + Array.from({ length: 27 }, () =>
    "0123456789abcdef"[Math.floor(Math.random() * 16)]
  ).join("");
}

async function waitForSession(context, tabIdValue) {
  const deadline = Date.now() + 10 * 60 * 1000;
  while (Date.now() < deadline) {
    const response = await context.request.get(`${baseUrl}/api/auth/session`, {
      headers: { "X-Fisioclara-Tab-ID": tabIdValue }
    });
    if (response.ok()) {
      const session = await response.json();
      if (session.authenticated) return session;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error("Google OAuth no completó el inicio de sesión dentro de 10 minutos.");
}

async function loginAccount(context, email) {
  const tabIdValue = tabId();
  const page = await context.newPage();
  console.log(`\nInicia sesión manualmente como ${email}`);
  await page.goto(
    `${baseUrl}/api/auth/google?tabId=${tabIdValue}&returnTo=/`,
    { waitUntil: "domcontentloaded", timeout: 120000 }
  );

  try {
    const session = await waitForSession(context, tabIdValue);
    if (session.email.toLowerCase() !== email.toLowerCase()) {
      throw new Error(`Google inició con ${session.email}, se esperaba ${email}.`);
    }
    return { context, page, tabIdValue, session };
  } catch (error) {
    throw error;
  }
}

async function provisionDianaAccount(context, ervin) {
  const provisionTabId = tabId();
  const page = await context.newPage();
  console.log(`\nInicia sesión manualmente como ${dianaEmail} para provisionarla.`);
  await page.goto(
    `${baseUrl}/api/auth/google?tabId=${provisionTabId}&returnTo=/`,
    { waitUntil: "domcontentloaded", timeout: 120000 }
  );

  const deadline = Date.now() + 10 * 60 * 1000;
  while (Date.now() < deadline) {
    const usersResponse = await ervin.context.request.get(`${baseUrl}/api/admin/users`, {
      headers: {
        "X-Fisioclara-Tab-ID": ervin.tabIdValue,
        "X-CSRF-Token": ervin.session.csrfToken
      }
    });
    if (usersResponse.ok()) {
      const { users } = await usersResponse.json();
      const diana = users.find((user) =>
        String(user.email).toLowerCase() === dianaEmail.toLowerCase()
      );
      if (diana) {
        return diana;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  throw new Error(
    `Diana no fue provisionada en 10 minutos. Completa el inicio manual como ${dianaEmail} y vuelve a ejecutar el comando.`
  );
}

async function refreshSession(context, ervin) {
  const response = await context.request.get(`${baseUrl}/api/auth/session`, {
    headers: { "X-Fisioclara-Tab-ID": ervin.tabIdValue }
  });
  if (!response.ok()) {
    return null;
  }
  const session = await response.json();
  if (!session.authenticated) return null;
  return session;
}
const profileDirectory = process.env.FISIOCLARA_REAL_PROFILE_DIR ||
  path.join(os.homedir(), ".cache", "fisioclara-real-oauth");
await mkdir(profileDirectory, { recursive: true });

const executableCandidates = [
  process.env.FISIOCLARA_REAL_EXECUTABLE,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/brave-browser",
  "/usr/bin/brave-browser-stable"
].filter(Boolean);
let executablePath = "";
for (const candidate of executableCandidates) {
  try {
    await access(candidate);
    executablePath = candidate;
    break;
  } catch {}
}

const context = await chromium.launchPersistentContext(profileDirectory, {
  headless: false,
  timeout: 120000,
  acceptDownloads: true,
  ...(executablePath ? { executablePath } : {}),
  args: [
    "--disable-blink-features=AutomationControlled",
    "--disable-sync",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-features=OptimizationHints,MediaRouter"
  ]
});

try {
  const ervin = await loginAccount(context, ervinEmail);
  console.log(`Administrador real autenticado: ${ervin.session.email} (${ervin.session.role})`);
  if (ervin.session.role !== "admin") {
    throw new Error("Ervin no recibió el rol de administrador.");
  }

  const usersResponse = await ervin.context.request.get(`${baseUrl}/api/admin/users`, {
    headers: {
      "X-Fisioclara-Tab-ID": ervin.tabIdValue,
      "X-CSRF-Token": ervin.session.csrfToken
    }
  });
  if (!usersResponse.ok()) {
    throw new Error(`No se pudo listar usuarios: HTTP ${usersResponse.status()}`);
  }
  const { users } = await usersResponse.json();
  let diana = users.find((user) =>
    String(user.email).toLowerCase() === dianaEmail.toLowerCase()
  );

  if (!diana) {
    diana = await provisionDianaAccount(context, ervin);
  }

  if (diana.status !== "activo") {
    const latestSession = await refreshSession(context, ervin);
    if (!latestSession) {
      throw new Error("La sesión de Ervin dejó de estar disponible antes de activar a Diana.");
    }
    ervin.session = latestSession;
    const activationPage = await context.newPage();
    await activationPage.addInitScript((tabIdValue) => {
      sessionStorage.setItem("fisioclara-tab-id", tabIdValue);
    }, ervin.tabIdValue);
    await activationPage.goto(baseUrl, {
      waitUntil: "domcontentloaded",
      timeout: 120000
    });
    await activationPage.waitForFunction(() => {
      const root = document.getElementById("applicationRoot");
      return root && !root.classList.contains("hidden");
    }, null, { timeout: 120000 });

    const activation = await activationPage.evaluate(async ({ url, tabIdValue, csrfToken, status }) => {
      const response = await fetch(url, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Fisioclara-Tab-ID": tabIdValue,
          "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify({ status })
      });
      return { statusCode: response.status, body: await response.text() };
    }, {
      url: `${baseUrl}/api/admin/users/${diana.id}`,
      tabIdValue: ervin.tabIdValue,
      csrfToken: latestSession.csrfToken,
      status: "activo"
    });
    await activationPage.close();
    if (activation.statusCode < 200 || activation.statusCode >= 300) {
      throw new Error(
        `No se pudo activar a Diana: HTTP ${activation.statusCode} ${activation.body.slice(0, 500)}`
      );
    }
  }

  const dianaLogin = await loginAccount(context, dianaEmail);
  console.log(`Usuario real autenticado: ${dianaLogin.session.email} (${dianaLogin.session.role})`);
  console.log("\nOAuth real y activación multicuenta completados.");
} finally {
  await context.close();
}
