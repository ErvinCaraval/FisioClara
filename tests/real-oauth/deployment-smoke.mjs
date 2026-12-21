const baseUrl = (process.env.FISIOCLARA_REAL_BASE_URL ||
  "https://fisioclara-api.vercel.app").replace(/\/$/, "");

async function probe(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    redirect: "manual",
    ...options
  });
  return { response, body: await response.text() };
}

const health = await probe("/api/health");
if (!health.response.ok) {
  throw new Error(`Health HTTP ${health.response.status}`);
}

const session = await probe("/api/auth/session");
if (!session.response.ok) {
  throw new Error(`Sesión HTTP ${session.response.status}`);
}
const sessionJson = JSON.parse(session.body);
if (sessionJson.authenticated !== false) {
  throw new Error("La sesión anónima no volvió como no autenticada.");
}
if (sessionJson.configured !== true) {
  throw new Error("Google OAuth no está configurado en el despliegue.");
}

const tabId = "deploy-" + "a".repeat(32);
const start = await probe(
  `/api/auth/google?tabId=${tabId}&returnTo=%2F`,
  { headers: { "Accept": "text/html" } }
);
if (start.response.status !== 302) {
  throw new Error(`OAuth start HTTP ${start.response.status}`);
}
const location = start.response.headers.get("location") || "";
if (!location.startsWith("https://accounts.google.com/")) {
  throw new Error("OAuth no redirige al proveedor Google.");
}

console.log(JSON.stringify({
  baseUrl,
  health: true,
  anonymousSession: true,
  oauthConfigured: true,
  googleRedirect: true
}));
