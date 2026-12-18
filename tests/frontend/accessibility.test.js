import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../frontend");

function token(block, name) {
  const match = block.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"));
  assert.ok(match, `Missing CSS token --${name}`);
  return match[1];
}

function relativeLuminance(color) {
  const channels = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)]
    .sort((first, second) => second - first);
  return (lighter + 0.05) / (darker + 0.05);
}

test("muted text meets WCAG AA contrast on light and dark app surfaces", async () => {
  const css = await fs.readFile(path.join(ROOT, "assets/css/tokens.css"), "utf8");
  const lightBlock = css.match(/:root,\s*\[data-theme="light"\]\s*\{([\s\S]*?)\}/)?.[1];
  const darkBlock = css.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\}/)?.[1];
  assert.ok(lightBlock, "Missing light theme tokens");
  assert.ok(darkBlock, "Missing dark theme tokens");

  const surfacePairs = [
    [lightBlock, "bg-page", "light page"],
    [lightBlock, "bg-card", "light card"],
    [lightBlock, "bg-subtle", "light subtle surface"],
    [darkBlock, "bg-page", "dark page"],
    [darkBlock, "bg-card", "dark card"],
    [darkBlock, "bg-subtle", "dark subtle surface"]
  ];

  for (const [theme, surface, label] of surfacePairs) {
    const ratio = contrastRatio(token(theme, "text-light"), token(theme, surface));
    assert.ok(ratio >= 4.5, `${label} contrast is ${ratio.toFixed(2)}:1; expected at least 4.5:1`);
  }
});

test("Material 3 semantic tokens cover the shared application palette", async () => {
  const css = await fs.readFile(path.join(ROOT, "assets/css/tokens.css"), "utf8");
  const requiredTokens = [
    "primary",
    "on-primary",
    "primary-container",
    "on-primary-container",
    "secondary",
    "tertiary",
    "surface",
    "surface-container",
    "surface-container-high",
    "on-surface",
    "on-surface-variant",
    "outline",
    "outline-variant",
    "error",
    "success",
    "warning",
    "info"
  ];
  for (const name of requiredTokens) {
    assert.match(css, new RegExp(`--${name}:`), `Missing Material 3 token --${name}`);
  }
});

test("shared MD3 surface stylesheet covers product views and mobile dialogs", async () => {
  const css = await fs.readFile(path.join(ROOT, "assets/css/md3.css"), "utf8");
  assert.match(css, /\.summary-page,/);
  assert.match(css, /\.agenda-page,/);
  assert.match(css, /\.money-page,/);
  assert.match(css, /\.history-page,/);
  assert.match(css, /\.period-config-dialog/);
  assert.match(css, /@media \(max-width: 767px\)/);
  assert.match(css, /prefers-reduced-motion/);
});

test("premium product layer extends the shared stylesheet bundle", async () => {
  const main = await fs.readFile(path.join(ROOT, "assets/css/main.css"), "utf8");
  const premium = await fs.readFile(path.join(ROOT, "assets/css/premium.css"), "utf8");
  assert.match(main, /@import url\("\.\/premium\.css"\)/);
  assert.match(premium, /--ease-standard/);
  assert.match(premium, /prefers-reduced-motion/);
  assert.match(premium, /@media \(max-width: 767px\)/);
});
