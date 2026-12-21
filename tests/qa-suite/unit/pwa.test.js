import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("PWA expone manifest, iconos y Service Worker precache", async () => {
  const manifest = JSON.parse(await readFile(
    new URL("../../..//frontend/manifest.webmanifest", import.meta.url),
    "utf8"
  ));
  assert.match(manifest.name, /FisioClara/);
  assert.equal(manifest.display, "standalone");
  assert.ok(Array.isArray(manifest.icons));
  assert.ok(manifest.icons.length >= 2);

  const index = await readFile(
    new URL("../../..//frontend/templates/pages/index.html", import.meta.url),
    "utf8"
  );
  assert.match(index, /manifest\.webmanifest/);

  const serviceWorker = await readFile(
    new URL("../../..//frontend/public/sw.js", import.meta.url),
    "utf8"
  );
  assert.match(serviceWorker, /install/);
  assert.match(serviceWorker, /activate/);
  assert.match(serviceWorker, /fetch/);
  assert.match(serviceWorker, /manifest\.webmanifest/);
});
