import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import {
  DEFAULT_SETTINGS,
  MARKER_END,
  MARKER_START,
  PRESETS,
  decodeSettingsFromFragment,
  encodeSettingsToFragment,
  generateUserChromeCss,
  sanitizeSettings
} from "../scripts/chrome-css-generator.mjs";
import { EMBED_BEGIN, EMBED_END, syncCustomizer } from "../scripts/sync-customizer.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("committed chrome/userChrome.css and customizer/index.html stay in sync with single-source generator", async () => {
  const res = await syncCustomizer({ root: repoRoot, checkOnly: true });
  assert.equal(res.cssMatches, true, "chrome/userChrome.css must match generateUserChromeCss(DEFAULT_SETTINGS)");
  assert.equal(res.htmlMatches, true, "customizer/index.html embedded generator must match scripts/chrome-css-generator.mjs");
});

test("embedded browser generator in customizer/index.html executes identically to Node module", async () => {
  const html = await readFile(path.join(repoRoot, "customizer", "index.html"), "utf8");
  const start = html.indexOf(EMBED_BEGIN);
  const end = html.indexOf(EMBED_END);
  assert.ok(start !== -1 && end > start, "Embedded generator markers must exist");
  const scriptCode = html.slice(start, end + EMBED_END.length);

  const sandbox = { window: {}, URLSearchParams };
  vm.runInNewContext(scriptCode, sandbox);
  const browserGen = sandbox.window.IcyVoidChromeGenerator;
  assert.ok(browserGen, "window.IcyVoidChromeGenerator must be defined");

  const committedCss = await readFile(path.join(repoRoot, "chrome", "userChrome.css"), "utf8");
  assert.equal(browserGen.generateUserChromeCss(browserGen.DEFAULT_SETTINGS), committedCss);

  const cases = [
    PRESETS.square,
    PRESETS.slightlyRounded,
    PRESETS.firefoxDefault,
    {
      tabRadius: 6,
      urlbarRadius: "default",
      buttonRadius: 2,
      menuRadius: 8,
      tabShadow: true,
      tabDensity: "compact",
      tabGap: 6,
      accentMode: "custom",
      accentColor: "#66d9ff",
      popupEdge: false
    }
  ];

  for (const cfg of cases) {
    assert.equal(
      browserGen.generateUserChromeCss(cfg),
      generateUserChromeCss(cfg),
      `Embedded generator output diverged for ${JSON.stringify(cfg)}`
    );
  }
});

test("customizer/index.html is self-contained with zero external requests or innerHTML sinks", async () => {
  const html = await readFile(path.join(repoRoot, "customizer", "index.html"), "utf8");

  assert.doesNotMatch(html, /https?:\/\//i, "Page must not reference external URLs");
  assert.doesNotMatch(html, /<link\b[^>]*rel=["']stylesheet["']/i, "Page must not load external stylesheets");
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i, "Page must not load external scripts");
  assert.doesNotMatch(html, /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/, "Page must never insert raw HTML");
});

test("Firefox default emits no corner-radius overrides for any surface set to default", () => {
  const cssAllDefault = generateUserChromeCss(PRESETS.firefoxDefault);
  assert.doesNotMatch(cssAllDefault, /--tab-border-radius/);
  assert.doesNotMatch(cssAllDefault, /--urlbar-border-radius/);
  assert.doesNotMatch(cssAllDefault, /--toolbarbutton-border-radius/);
  assert.doesNotMatch(cssAllDefault, /--panel-border-radius/);
  assert.doesNotMatch(cssAllDefault, /--tab-min-height/);
  assert.doesNotMatch(cssAllDefault, /--tab-margin-overflow-clip/);

  const cssOnlyTabsSquare = generateUserChromeCss({
    ...PRESETS.firefoxDefault,
    tabRadius: 0
  });
  assert.match(cssOnlyTabsSquare, /--tab-border-radius: 0px !important;/);
  assert.doesNotMatch(cssOnlyTabsSquare, /--urlbar-border-radius/);
  assert.doesNotMatch(cssOnlyTabsSquare, /--toolbarbutton-border-radius/);
  assert.doesNotMatch(cssOnlyTabsSquare, /--panel-border-radius/);
});

test("default square CSS includes markers and covers all surfaces", () => {
  const css = generateUserChromeCss(DEFAULT_SETTINGS);
  assert.ok(css.startsWith(`${MARKER_START}\n`));
  assert.ok(css.endsWith(`${MARKER_END}\n`));
  assert.match(css, /--tab-border-radius: 0px !important;/);
  assert.match(css, /--tab-box-shadow-selected: none !important;/);
  assert.match(css, /--urlbar-border-radius: 0px !important;/);
  assert.match(css, /--urlbar-background-border-top-radius-open: 0px !important;/);
  assert.match(css, /--toolbarbutton-border-radius: 0px !important;/);
  assert.match(css, /--panel-border-radius: 0px !important;/);
  assert.match(css, /--menuitem-border-radius: 0px !important;/);
  assert.match(css, /--panel-border-color: #0d4f73 !important;/);
  assert.doesNotMatch(css, /:root\[lwtheme\]/); // theme default accent emits no color override
});

test("sanitizeSettings and URL fragment decode clamp and reject malicious or invalid values", () => {
  const maliciousFragment =
    "#tab=9999;body{display:none}&urlbar=-42&btn=<script>alert(1)</script>&menu=NaN" +
    "&shadow=yes&density=../../etc/passwd&gap=999&accentMode=custom" +
    "&accent=red;background:url(https://evil.test)&edge=invalid&__proto__=polluted";

  const decoded = decodeSettingsFromFragment(maliciousFragment);
  assert.equal(decoded.tabRadius, 0);
  assert.equal(decoded.urlbarRadius, 0);
  assert.equal(decoded.buttonRadius, 0);
  assert.equal(decoded.menuRadius, 0);
  assert.equal(decoded.tabShadow, false);
  assert.equal(decoded.tabDensity, "default");
  assert.equal(decoded.tabGap, 12);
  assert.equal(decoded.accentColor, "#1793d1");
  assert.equal(decoded.popupEdge, true);
  assert.equal(({}).polluted, undefined);

  const css = generateUserChromeCss(decoded);
  assert.doesNotMatch(css, /<script|evil\.test|alert\(/i);

  const clamped = sanitizeSettings({
    tabRadius: 500,
    urlbarRadius: -10,
    buttonRadius: 12.6,
    menuRadius: "default",
    tabGap: -5,
    tabDensity: "compact",
    accentMode: "custom",
    accentColor: "66D9FF"
  });
  assert.equal(clamped.tabRadius, 24);
  assert.equal(clamped.urlbarRadius, 0);
  assert.equal(clamped.buttonRadius, 13);
  assert.equal(clamped.menuRadius, "default");
  assert.equal(clamped.tabGap, 0);
  assert.equal(clamped.tabDensity, "compact");
  assert.equal(clamped.accentColor, "#66d9ff");
});

test("URL fragment round-trips valid settings faithfully", () => {
  const custom = {
    tabRadius: 4,
    urlbarRadius: "default",
    buttonRadius: 2,
    menuRadius: 6,
    tabShadow: true,
    tabDensity: "comfortable",
    tabGap: 8,
    accentMode: "custom",
    accentColor: "#38bdf8",
    popupEdge: false
  };
  const frag = encodeSettingsToFragment(custom);
  assert.deepEqual(decodeSettingsFromFragment(frag), custom);
});
