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
