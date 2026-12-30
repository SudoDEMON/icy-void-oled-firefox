import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const EXPECTED_ID = "{bb99798d-c9d5-4426-97ed-7a730b62bd15}";

export const ALLOWED_TOP_LEVEL_KEYS = [
  "manifest_version",
  "name",
  "version",
  "description",
  "browser_specific_settings",
  "theme"
];

export const BLACK_SURFACES = [
  "frame",
  "frame_inactive",
  "ntp_background",
  "ntp_card_background",
  "popup",
  "sidebar",
  "sidebar_border",
  "tab_selected",
  "toolbar",
  "toolbar_bottom_separator",
  "toolbar_field",
  "toolbar_field_border",
  "toolbar_field_focus",
  "toolbar_top_separator",
  "toolbar_vertical_separator"
];

export const REQUIRED_COLOR_KEYS = [
  "frame",
  "frame_inactive",
  "tab_background_text",
  "tab_loading",
  "tab_text",
  "tab_line",
  "tab_selected",
  "toolbar",
  "toolbar_text",
  "bookmark_text",
  "toolbar_field",
  "toolbar_field_text",
  "toolbar_field_border",
  "toolbar_field_focus",
  "toolbar_field_text_focus",
  "toolbar_field_border_focus",
  "toolbar_field_highlight",
  "toolbar_field_highlight_text",
  "toolbar_top_separator",
  "toolbar_bottom_separator",
  "toolbar_vertical_separator",
  "icons",
  "icons_attention",
  "button_background_hover",
  "button_background_active",
  "popup",
  "popup_text",
  "popup_border",
  "popup_highlight",
  "popup_highlight_text",
  "ntp_background",
  "ntp_card_background",
  "ntp_text",
  "sidebar",
  "sidebar_border",
  "sidebar_text",
  "sidebar_highlight",
  "sidebar_highlight_text"
];

const HEX_COLOR_RE = /^#([0-9a-f]{6})$/;
const RGBA_COLOR_RE =
  /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0(?:\.\d+)?|1(?:\.0+)?)\s*\)$/;
const VERSION_RE = /^\d+\.\d+\.\d+$/;
const MIN_VERSION_RE = /^(\d+)\.(\d+)(?:\.(\d+))?$/;

const TEXT_CONTRAST_MIN = 4.5;
const ACCENT_CONTRAST_MIN = 3.0;

export function parseColor(value, label = "color") {
  assert.equal(typeof value, "string", `${label} must be a string`);

  const hexMatch = HEX_COLOR_RE.exec(value);
  if (hexMatch) {
    const hex = hexMatch[1];
    return {
      r: Number.parseInt(hex.slice(0, 2), 16),
      g: Number.parseInt(hex.slice(2, 4), 16),
      b: Number.parseInt(hex.slice(4, 6), 16),
      a: 1
    };
  }

  const rgbaMatch = RGBA_COLOR_RE.exec(value);
  if (rgbaMatch) {
    const r = Number.parseInt(rgbaMatch[1], 10);
    const g = Number.parseInt(rgbaMatch[2], 10);
    const b = Number.parseInt(rgbaMatch[3], 10);
    const a = Number.parseFloat(rgbaMatch[4]);
    assert.ok(r >= 0 && r <= 255, `${label} red channel out of range: ${value}`);
    assert.ok(g >= 0 && g <= 255, `${label} green channel out of range: ${value}`);
    assert.ok(b >= 0 && b <= 255, `${label} blue channel out of range: ${value}`);
    assert.ok(Number.isFinite(a) && a >= 0 && a <= 1, `${label} alpha out of range: ${value}`);
    return { r, g, b, a };
  }

  assert.fail(`${label} has malformed color value "${value}" (expected lowercase #rrggbb or rgba(r, g, b, a))`);
}

export function compositeOver(fg, bg = { r: 0, g: 0, b: 0, a: 1 }) {
  const alpha = fg.a;
  return {
    r: fg.r * alpha + bg.r * (1 - alpha),
    g: fg.g * alpha + bg.g * (1 - alpha),
    b: fg.b * alpha + bg.b * (1 - alpha),
    a: 1
  };
}

function srgbToLinear(channel) {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb) {
  return (
    0.2126 * srgbToLinear(rgb.r) +
    0.7152 * srgbToLinear(rgb.g) +
    0.0722 * srgbToLinear(rgb.b)
  );
}

export function contrastRatio(fgColor, bgColor) {
  const bgOpaque = compositeOver(bgColor, { r: 0, g: 0, b: 0, a: 1 });
  const fgOpaque = compositeOver(fgColor, bgOpaque);
  const l1 = relativeLuminance(fgOpaque);
  const l2 = relativeLuminance(bgOpaque);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function sameCompositeRgb(a, b) {
  const ca = compositeOver(a);
  const cb = compositeOver(b);
  return (
    Math.round(ca.r) === Math.round(cb.r) &&
    Math.round(ca.g) === Math.round(cb.g) &&
    Math.round(ca.b) === Math.round(cb.b)
  );
}

function assertExactKeys(obj, allowedKeys, label) {
  assert.ok(obj && typeof obj === "object" && !Array.isArray(obj), `${label} must be an object`);
  const actualKeys = Object.keys(obj);
  const allowedSet = new Set(allowedKeys);
  const unknown = actualKeys.filter((k) => !allowedSet.has(k));
  const missing = allowedKeys.filter((k) => !(k in obj));
  assert.deepEqual(unknown, [], `${label} contains unknown keys: ${unknown.join(", ")}`);
  assert.deepEqual(missing, [], `${label} is missing required keys: ${missing.join(", ")}`);
}

export function validateTheme({ manifest, pkg, pkgLock, srcEntries }) {
  assertExactKeys(manifest, ALLOWED_TOP_LEVEL_KEYS, "manifest");
  assert.equal(manifest.manifest_version, 2, "Firefox static themes use manifest v2");
  assert.equal(typeof manifest.name, "string", "manifest.name must be a string");
  assert.ok(manifest.name.trim().length > 0, "manifest.name must not be empty");
  assert.equal(typeof manifest.description, "string", "manifest.description must be a string");
  assert.ok(manifest.description.trim().length > 0, "manifest.description must not be empty");

  assert.match(String(manifest.version ?? ""), VERSION_RE, "manifest.version must be x.y.z");
  assert.equal(manifest.version, pkg?.version, "package.json and manifest versions must match");
  assert.equal(manifest.version, pkgLock?.version, "package-lock.json top-level version must match");
  assert.equal(
    manifest.version,
    pkgLock?.packages?.[""]?.version,
    'package-lock.json packages[""].version must match'
  );

  assertExactKeys(manifest.browser_specific_settings, ["gecko"], "browser_specific_settings");
  const gecko = manifest.browser_specific_settings.gecko;
  assertExactKeys(gecko, ["id", "strict_min_version"], "browser_specific_settings.gecko");
  assert.equal(
    gecko.id,
    EXPECTED_ID,
    "Keep the existing AMO add-on ID so upgrades replace the existing listing"
  );
  const minVersionMatch = MIN_VERSION_RE.exec(String(gecko.strict_min_version ?? ""));
  assert.ok(minVersionMatch, "gecko.strict_min_version must be a valid Firefox version");
  assert.ok(
    Number.parseInt(minVersionMatch[1], 10) >= 100,
    "gecko.strict_min_version must be >= 100.0 for color_scheme and content_color_scheme"
  );

  assertExactKeys(manifest.theme, ["colors", "properties"], "theme");
  assertExactKeys(manifest.theme.properties, ["color_scheme", "content_color_scheme"], "theme.properties");
  assert.equal(manifest.theme.properties.color_scheme, "dark");
  assert.equal(manifest.theme.properties.content_color_scheme, "dark");

  const colors = manifest.theme.colors;
  assertExactKeys(colors, REQUIRED_COLOR_KEYS, "theme.colors");

  const parsed = {};
  for (const key of REQUIRED_COLOR_KEYS) {
    parsed[key] = parseColor(colors[key], `theme.colors.${key}`);
  }

  for (const key of BLACK_SURFACES) {
    assert.equal(colors[key], "#000000", `${key} must remain OLED black`);
  }

  assert.ok(
    !sameCompositeRgb(parsed.popup_border, parsed.popup),
    "popup_border must differ from popup"
  );
  const popupBorderLum = relativeLuminance(compositeOver(parsed.popup_border));
  assert.ok(
    popupBorderLum > 0 && popupBorderLum <= 0.15,
    `popup_border must stay a subtle low-luminance OLED edge (got luminance ${popupBorderLum.toFixed(4)})`
  );

  // Distinctness checks
  assert.ok(
    !sameCompositeRgb(parsed.tab_line, parsed.tab_selected),
    "tab_line must differ from tab_selected"
  );
  assert.ok(
    !sameCompositeRgb(parsed.icons_attention, parsed.icons),
    "icons_attention must differ from icons"
  );
  assert.ok(
    !sameCompositeRgb(parsed.toolbar_field_border_focus, parsed.toolbar_field_border),
    "toolbar_field_border_focus must differ from toolbar_field_border"
  );
  assert.ok(
    !sameCompositeRgb(parsed.toolbar_field_highlight, parsed.toolbar_field),
    "toolbar_field_highlight must differ from toolbar_field"
  );
  assert.ok(
    !sameCompositeRgb(parsed.toolbar_field_highlight, parsed.toolbar_field_focus),
    "toolbar_field_highlight must differ from toolbar_field_focus"
  );
  assert.ok(
    !sameCompositeRgb(parsed.popup_highlight, parsed.popup),
    "popup_highlight must differ from popup"
  );
  assert.ok(
    !sameCompositeRgb(parsed.sidebar_highlight, parsed.sidebar),
    "sidebar_highlight must differ from sidebar"
  );
  assert.ok(
    !sameCompositeRgb(parsed.button_background_hover, parsed.toolbar),
    "button_background_hover must differ from toolbar"
  );
  assert.ok(
    !sameCompositeRgb(parsed.button_background_active, parsed.toolbar),
    "button_background_active must differ from toolbar"
  );
  assert.ok(
    !sameCompositeRgb(parsed.button_background_active, parsed.button_background_hover),
    "button_background_active must differ from button_background_hover"
  );

  // WCAG contrast checks: text >= 4.5:1
  const textPairs = [
    ["tab_background_text", "frame"],
    ["tab_background_text", "frame_inactive"],
    ["tab_text", "tab_selected"],
    ["toolbar_text", "toolbar"],
    ["bookmark_text", "toolbar"],
    ["toolbar_text", "button_background_hover"],
    ["toolbar_text", "button_background_active"],
    ["bookmark_text", "button_background_hover"],
    ["bookmark_text", "button_background_active"],
    ["toolbar_field_text", "toolbar_field"],
    ["toolbar_field_text_focus", "toolbar_field_focus"],
    ["toolbar_field_highlight_text", "toolbar_field_highlight"],
    ["popup_text", "popup"],
    ["popup_highlight_text", "popup_highlight"],
    ["ntp_text", "ntp_background"],
    ["ntp_text", "ntp_card_background"],
    ["sidebar_text", "sidebar"],
    ["sidebar_highlight_text", "sidebar_highlight"]
  ];

  for (const [fgKey, bgKey] of textPairs) {
    const ratio = contrastRatio(parsed[fgKey], parsed[bgKey]);
    assert.ok(
      ratio >= TEXT_CONTRAST_MIN,
      `Text contrast ${fgKey} on ${bgKey} must be >= ${TEXT_CONTRAST_MIN}:1 (got ${ratio.toFixed(2)}:1)`
    );
  }

  // WCAG contrast checks: icons/accents >= 3.0:1
  const accentPairs = [
    ["icons", "toolbar"],
    ["icons", "button_background_hover"],
    ["icons", "button_background_active"],
    ["icons_attention", "toolbar"],
    ["icons_attention", "button_background_hover"],
    ["icons_attention", "button_background_active"],
    ["tab_line", "tab_selected"],
    ["tab_loading", "tab_selected"],
    ["tab_loading", "frame"],
    ["toolbar_field_border_focus", "toolbar_field_focus"],
    ["toolbar_field_border_focus", "toolbar"]
  ];

  for (const [fgKey, bgKey] of accentPairs) {
    const ratio = contrastRatio(parsed[fgKey], parsed[bgKey]);
    assert.ok(
      ratio >= ACCENT_CONTRAST_MIN,
      `Icon/accent contrast ${fgKey} on ${bgKey} must be >= ${ACCENT_CONTRAST_MIN}:1 (got ${ratio.toFixed(2)}:1)`
    );
  }

  if (srcEntries !== undefined) {
    assert.deepEqual(
      [...srcEntries].sort(),
      ["manifest.json"],
      `src/ must contain only manifest.json (found: ${srcEntries.join(", ")})`
    );
  }

  return {
    blackSurfaceCount: BLACK_SURFACES.length,
    colorKeyCount: REQUIRED_COLOR_KEYS.length,
    textPairCount: textPairs.length,
    accentPairCount: accentPairs.length
  };
}

export async function runProjectCheck(repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")) {
  const [manifestRaw, pkgRaw, pkgLockRaw, srcEntries] = await Promise.all([
    readFile(path.join(repoRoot, "src", "manifest.json"), "utf8"),
    readFile(path.join(repoRoot, "package.json"), "utf8"),
    readFile(path.join(repoRoot, "package-lock.json"), "utf8"),
    readdir(path.join(repoRoot, "src"))
  ]);

  return validateTheme({
    manifest: JSON.parse(manifestRaw),
    pkg: JSON.parse(pkgRaw),
    pkgLock: JSON.parse(pkgLockRaw),
    srcEntries
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = await runProjectCheck();
  console.log(
    `Theme check passed: ${summary.colorKeyCount} color keys, ${summary.blackSurfaceCount} OLED black surfaces, ${summary.textPairCount} text contrast pairs (>=4.5:1), ${summary.accentPairCount} icon/accent pairs (>=3:1).`
  );
}
