import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifestUrl = new URL("../src/manifest.json", import.meta.url);
const manifest = JSON.parse(await readFile(manifestUrl, "utf8"));
const colors = manifest.theme?.colors ?? {};

const expectedId = "{bb99798d-c9d5-4426-97ed-7a730b62bd15}";
const blackSurfaces = [
  "frame",
  "frame_inactive",
  "ntp_background",
  "ntp_card_background",
  "popup",
  "popup_border",
  "sidebar",
  "sidebar_border",
  "tab_background_separator",
  "tab_selected",
  "toolbar",
  "toolbar_bottom_separator",
  "toolbar_field",
  "toolbar_field_border",
  "toolbar_field_focus",
  "toolbar_top_separator",
  "toolbar_vertical_separator"
];

assert.equal(manifest.manifest_version, 2, "Firefox static themes use manifest v2");
assert.equal(
  manifest.browser_specific_settings?.gecko?.id,
  expectedId,
  "Keep the existing AMO add-on ID so upgrades replace version 1.2"
);
assert.equal(
  manifest.version,
  JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version,
  "package.json and manifest versions must match"
);
assert.equal(manifest.theme?.properties?.color_scheme, "dark");
assert.equal(manifest.theme?.properties?.content_color_scheme, "dark");

for (const key of blackSurfaces) {
  assert.equal(colors[key], "#000000", `${key} must remain OLED black`);
}

assert.ok(colors.tab_background_text, "Background-tab text color is required");
assert.ok(colors.toolbar_text, "Toolbar text color is required");

console.log(`Theme check passed: ${blackSurfaces.length} OLED surfaces are explicit.`);
