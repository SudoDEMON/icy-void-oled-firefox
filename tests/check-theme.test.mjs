import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  contrastRatio,
  parseColor,
  runProjectCheck,
  validateTheme
} from "../scripts/check-theme.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function loadFixtures() {
  const [manifest, pkg, pkgLock] = await Promise.all([
    readFile(path.join(repoRoot, "src", "manifest.json"), "utf8").then(JSON.parse),
    readFile(path.join(repoRoot, "package.json"), "utf8").then(JSON.parse),
    readFile(path.join(repoRoot, "package-lock.json"), "utf8").then(JSON.parse)
  ]);
  return {
    manifest,
    pkg,
    pkgLock,
    srcEntries: ["manifest.json"]
  };
}

test("current repository passes full theme check", async () => {
  const result = await runProjectCheck(repoRoot);
  assert.equal(result.blackSurfaceCount, 15);
  assert.equal(result.colorKeyCount, 38);
});

test("rejects unknown top-level manifest key", async () => {
  const fx = await loadFixtures();
  fx.manifest.permissions = ["tabs"];
  assert.throws(() => validateTheme(fx), /unknown keys: permissions/);
});

test("rejects unknown theme color key", async () => {
  const fx = await loadFixtures();
  fx.manifest.theme.colors.tab_background_separator = "#000000";
  assert.throws(() => validateTheme(fx), /unknown keys: tab_background_separator/);
});

test("rejects missing required theme color key", async () => {
  const fx = await loadFixtures();
  delete fx.manifest.theme.colors.popup_border;
  assert.throws(() => validateTheme(fx), /missing required keys: popup_border/);
});

test("rejects malformed color strings", async () => {
  const fx1 = await loadFixtures();
  fx1.manifest.theme.colors.icons = "#1793D1"; // uppercase not allowed
  assert.throws(() => validateTheme(fx1), /malformed color/);

  const fx2 = await loadFixtures();
  fx2.manifest.theme.colors.button_background_active = "rgba(300, 0, 0, 0.2)";
  assert.throws(() => validateTheme(fx2), /red channel out of range/);

  const fx3 = await loadFixtures();
  fx3.manifest.theme.colors.icons_attention = "blue";
  assert.throws(() => validateTheme(fx3), /malformed color/);
});

test("rejects non-black OLED surface", async () => {
  const fx = await loadFixtures();
  fx.manifest.theme.colors.frame_inactive = "#050505";
  assert.throws(() => validateTheme(fx), /frame_inactive must remain OLED black/);
});

test("rejects low text contrast (< 4.5:1)", async () => {
  const fx = await loadFixtures();
  fx.manifest.theme.colors.toolbar_text = "#0d4f73";
  assert.throws(() => validateTheme(fx), /Text contrast toolbar_text on toolbar/);
});

test("rejects high-alpha button_background_active breaking text contrast", async () => {
  const fx = await loadFixtures();
  fx.manifest.theme.colors.button_background_active = "rgba(23, 147, 209, 0.35)";
  assert.throws(() => validateTheme(fx), /Text contrast toolbar_text on button_background_active/);
});

test("rejects low icon/accent contrast (< 3.0:1)", async () => {
  const fx = await loadFixtures();
  fx.manifest.theme.colors.tab_line = "#0a334a";
  assert.throws(() => validateTheme(fx), /Icon\/accent contrast tab_line on tab_selected/);
});

test("rejects indistinct tab_line, icons_attention, focus border, and highlights", async () => {
  const fx1 = await loadFixtures();
  fx1.manifest.theme.colors.tab_line = "#000000";
  assert.throws(() => validateTheme(fx1), /tab_line must differ from tab_selected/);

  const fx2 = await loadFixtures();
  fx2.manifest.theme.colors.icons_attention = fx2.manifest.theme.colors.icons;
  assert.throws(() => validateTheme(fx2), /icons_attention must differ from icons/);

  const fx3 = await loadFixtures();
  fx3.manifest.theme.colors.toolbar_field_border_focus = "#000000";
  assert.throws(() => validateTheme(fx3), /toolbar_field_border_focus must differ/);

  const fx4 = await loadFixtures();
  fx4.manifest.theme.colors.popup_highlight = "#000000";
  assert.throws(() => validateTheme(fx4), /popup_highlight must differ from popup/);

  const fx5 = await loadFixtures();
  fx5.manifest.theme.colors.sidebar_highlight = "#000000";
  assert.throws(() => validateTheme(fx5), /sidebar_highlight must differ from sidebar/);

  const fx6 = await loadFixtures();
  fx6.manifest.theme.colors.popup_border = "#000000";
  assert.throws(() => validateTheme(fx6), /popup_border must differ from popup/);
});

test("rejects invalid version format and version mismatches", async () => {
  const fx1 = await loadFixtures();
  fx1.manifest.version = "1.4";
  fx1.pkg.version = "1.4";
  fx1.pkgLock.version = "1.4";
  fx1.pkgLock.packages[""].version = "1.4";
  assert.throws(() => validateTheme(fx1), /manifest\.version must be x\.y\.z/);

  const fx2 = await loadFixtures();
  fx2.pkgLock.packages[""].version = "1.3.0";
  assert.throws(() => validateTheme(fx2), /package-lock\.json packages\[""\]\.version must match/);
});

test("rejects unexpected files in src/", async () => {
  const fx = await loadFixtures();
  fx.srcEntries = ["manifest.json", "userChrome.css"];
  assert.throws(() => validateTheme(fx), /src\/ must contain only manifest\.json/);
});

test("rejects missing or too-low gecko strict_min_version", async () => {
  const fx = await loadFixtures();
  fx.manifest.browser_specific_settings.gecko.strict_min_version = "95.0";
  assert.throws(() => validateTheme(fx), /strict_min_version must be >= 100\.0/);
});

test("contrast helper computes accurate WCAG contrast with alpha compositing", () => {
  const black = parseColor("#000000");
  const icy = parseColor("#1793d1");
  const activeBg = parseColor("rgba(23, 147, 209, 0.24)");
  assert.ok(contrastRatio(icy, black) > 6.1);
  assert.ok(contrastRatio(icy, activeBg) >= 4.5);
});
