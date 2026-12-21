import playwright from "../../../frontend/node_modules/@playwright/test/index.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const qaRoot = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(qaRoot, "../../..");
const { defineConfig } = playwright;
const webkitGraphicsEnv = {
  WEBKIT_DISABLE_COMPOSITING_MODE: "1",
  WEBKIT_DISABLE_DMABUF_RENDERER: "1",
  LIBGL_ALWAYS_SOFTWARE: "1"
};
const demoSlowMo = Number(process.env.QA_DEMO_SLOW_MO || 0);

export default defineConfig({
  testDir: qaRoot,
  testMatch: "*.spec.js",
  timeout: 120000,
  expect: { timeout: 8000 },
  fullyParallel: false,
  workers: 1,
  retries: 1,
  reporter: [["list"], ["html", { outputFolder: path.join(projectRoot, "tests/qa-suite/reports/playwright"), open: "never" }]],
  outputDir: path.join(projectRoot, "tests/qa-suite/reports/playwright-artifacts"),
  use: {
    baseURL: "http://127.0.0.1:4183",
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    ...(demoSlowMo > 0
      ? { launchOptions: { slowMo: demoSlowMo } }
      : {})
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium", viewport: { width: 1280, height: 720 } } },
    { name: "tablet-chromium", use: { browserName: "chromium", ...playwright.devices["iPad Mini"] } },
    { name: "firefox", use: { browserName: "firefox", viewport: { width: 1280, height: 720 } } },
    {
      name: "webkit",
      use: {
        browserName: "webkit",
        viewport: { width: 1280, height: 720 },
        launchOptions: {
          timeout: 120000,
          env: webkitGraphicsEnv
        }
      }
    },
    { name: "mobile-chromium", use: { browserName: "chromium", ...playwright.devices["Pixel 7"] } },
    {
      name: "mobile-webkit",
      use: {
        browserName: "webkit",
        ...playwright.devices["iPhone 13"],
        launchOptions: {
          timeout: 120000,
          env: webkitGraphicsEnv
        }
      }
    }
  ],
  webServer: [
    {
      command: "NODE_ENV=test node tests/qa-suite/e2e/server.mjs",
      cwd: projectRoot,
      url: "http://127.0.0.1:4184/api/health",
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        HTTP_PROXY: "",
        HTTPS_PROXY: "",
        ALL_PROXY: "",
        NO_PROXY: "127.0.0.1,localhost",
        NODE_USE_ENV_PROXY: "0",
        DATABASE_URL: process.env.DATABASE_URL || "",
        DATABASE_MIGRATIONS_URL: process.env.DATABASE_MIGRATIONS_URL || process.env.DATABASE_URL || ""
      }
    },
    {
      command: "FISIOCLARA_API_PROXY_TARGET=http://127.0.0.1:4184 npm --prefix frontend run dev -- --mode test --port 4183",
      cwd: projectRoot,
      url: "http://127.0.0.1:4183/",
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        HTTP_PROXY: "",
        HTTPS_PROXY: "",
        ALL_PROXY: "",
        NO_PROXY: "127.0.0.1,localhost",
        NODE_USE_ENV_PROXY: "0"
      }
    }
  ]
});
