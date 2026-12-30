import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { DEFAULT_SETTINGS, generateUserChromeCss } from "./chrome-css-generator.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const EMBED_BEGIN = "// === BEGIN GENERATED: scripts/chrome-css-generator.mjs ===";
export const EMBED_END = "// === END GENERATED: scripts/chrome-css-generator.mjs ===";

export function buildEmbeddedGeneratorScript(esmSource) {
  const exportedNames = [];
  const transformed = esmSource
    .replace(/^export\s+(const|function)\s+([A-Za-z0-9_]+)/gm, (_, kind, name) => {
      exportedNames.push(name);
      return `${kind} ${name}`;
    })
    .trimEnd();

  return [
    EMBED_BEGIN,
    "window.IcyVoidChromeGenerator = (() => {",
    '"use strict";',
    transformed,
    `return Object.freeze({ ${exportedNames.join(", ")} });`,
    "})();",
    EMBED_END
  ].join("\n");
}

export async function syncCustomizer({ root = repoRoot, checkOnly = false } = {}) {
  const generatorPath = path.join(root, "scripts", "chrome-css-generator.mjs");
  const cssPath = path.join(root, "chrome", "userChrome.css");
  const htmlPath = path.join(root, "customizer", "index.html");

  const esmSource = await readFile(generatorPath, "utf8");
  const expectedCss = generateUserChromeCss(DEFAULT_SETTINGS);
  const expectedEmbed = buildEmbeddedGeneratorScript(esmSource);

  const html = await readFile(htmlPath, "utf8");
  const startIdx = html.indexOf(EMBED_BEGIN);
  const endIdx = html.indexOf(EMBED_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error(`Missing generator sync markers in ${htmlPath}`);
  }
  const expectedHtml =
    html.slice(0, startIdx) + expectedEmbed + html.slice(endIdx + EMBED_END.length);

  if (checkOnly) {
    const currentCss = await readFile(cssPath, "utf8");
    return {
      cssMatches: currentCss === expectedCss,
      htmlMatches: html === expectedHtml,
      expectedCss,
      expectedEmbed
    };
  }

  await mkdir(path.dirname(cssPath), { recursive: true });
  await writeFile(cssPath, expectedCss, "utf8");
  await writeFile(htmlPath, expectedHtml, "utf8");
  return { cssPath, htmlPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes("--check");
  const res = await syncCustomizer({ checkOnly });
  if (checkOnly) {
    if (!res.cssMatches || !res.htmlMatches) {
      console.error("Customizer artifacts are out of sync with scripts/chrome-css-generator.mjs.");
      process.exit(1);
    }
    console.log("Customizer sync check passed.");
  } else {
    console.log(`Synced ${res.cssPath} and ${res.htmlPath}`);
  }
}
