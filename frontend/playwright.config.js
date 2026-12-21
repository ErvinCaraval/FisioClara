import { defineConfig } from "@playwright/test";

const launchOpciones = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
  : undefined;

export default defineConfig({
  testDir: "../tests/frontend/e2e",
  timeout: process.env.CI ? 120000 : 30000,
  expect: { timeout: 8000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  outputDir: "./test-results/playwright",
  use: {
    baseURL: "http://127.0.0.1:4176",
    browserName: "chromium",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    ...(launchOpciones ? { launchOptions: launchOpciones } : {})
  },
  webServer: [
    {
      command: "FISIOCLARA_INITIAL_ADMIN_EMAIL= FISIOCLARA_SECURE_COOKIES= NODE_ENV=test node --env-file-if-exists=../.env.development ../tests/frontend/e2e/server.mjs",
      url: "http://127.0.0.1:4174/api/health",
      reuseExistingServer: false,
      timeout: 30000,
      stdout: "pipe",
      stderr: "pipe"
    },
    {
      command: "FISIOCLARA_API_PROXY_TARGET=http://127.0.0.1:4174 npm run dev -- --mode test --port 4176",
      url: "http://127.0.0.1:4176/",
      reuseExistingServer: false,
      timeout: 30000,
      stdout: "pipe",
      stderr: "pipe"
    }
  ]
});
