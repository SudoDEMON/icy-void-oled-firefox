/*
 * Single-source userChrome.css generator for iCY//VOiD (OLED).
 * Targeted at VOiDFOX / Firefox 164.0a1 (with browser.nova.enabled = true).
 *
 * Pure zero-dependency JavaScript so the exact same code runs in Node
 * (generating chrome/userChrome.css and tests) and embedded inside
 * customizer/index.html for offline file:// usage.
 */

export const MARKER_START = "/* === BEGIN iCY//VOiD (OLED) CHROME CUSTOMIZER === */";
export const MARKER_END = "/* === END iCY//VOiD (OLED) CHROME CUSTOMIZER === */";

export const THEME_ACCENT = "#1793d1";
export const THEME_POPUP_EDGE = "#0d4f73";

export const TAB_DENSITY_PX = Object.freeze({
  default: null,
  compact: 28,
  normal: 32,
  comfortable: 36,
  tall: 40
});

export const PRESETS = Object.freeze({
  square: Object.freeze({
    tabRadius: 0,
    urlbarRadius: 0,
    buttonRadius: 0,
    menuRadius: 0,
    tabShadow: false,
    tabDensity: "default",
    tabGap: 2,
    accentMode: "theme",
    accentColor: THEME_ACCENT,
    popupEdge: true
  }),
  slightlyRounded: Object.freeze({
    tabRadius: 4,
    urlbarRadius: 4,
    buttonRadius: 4,
    menuRadius: 6,
    tabShadow: false,
    tabDensity: "default",
    tabGap: 4,
    accentMode: "theme",
    accentColor: THEME_ACCENT,
    popupEdge: true
  }),
  firefoxDefault: Object.freeze({
    tabRadius: "default",
    urlbarRadius: "default",
    buttonRadius: "default",
    menuRadius: "default",
    tabShadow: false,
    tabDensity: "default",
    tabGap: "default",
    accentMode: "theme",
    accentColor: THEME_ACCENT,
    popupEdge: true
  })
});

export const DEFAULT_SETTINGS = PRESETS.square;

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/;

function clampInt(value, min, max, fallback) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.min(max, Math.max(min, Math.round(value)));
  }
  if (typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value.trim())) {
    const num = Number(value.trim());
    if (Number.isFinite(num)) {
      return Math.min(max, Math.max(min, Math.round(num)));
    }
  }
  return fallback;
}

function sanitizeRadius(value, fallback) {
  if (value === "default" || value === null) {
    return "default";
  }
  return clampInt(value, 0, 24, fallback);
}

function sanitizeGap(value, fallback) {
  if (value === "default" || value === null) {
    return "default";
  }
  return clampInt(value, 0, 12, fallback);
}

function sanitizeBool(value, fallback) {
  if (typeof value === "boolean") {
    return value;
  }
  if (value === "1" || value === "true" || value === "on") {
    return true;
  }
  if (value === "0" || value === "false" || value === "off") {
    return false;
  }
  return fallback;
}

function sanitizeHexColor(value, fallback) {
  if (typeof value !== "string") {
    return fallback;
  }
  const normalized = value.trim().toLowerCase();
  const withHash = normalized.startsWith("#") ? normalized : `#${normalized}`;
  return HEX_COLOR_RE.test(withHash) ? withHash : fallback;
}

function sanitizeDensity(value, fallback) {
  if (typeof value === "string" && Object.prototype.hasOwnProperty.call(TAB_DENSITY_PX, value)) {
    return value;
  }
  return fallback;
}

function hexToRgb(hex) {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16)
  };
}

function rgbToHex(r, g, b) {
  const toByte = (n) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function relativeLuminance(rgb) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function derivePopupEdgeColor(accentHex) {
  const safeHex = sanitizeHexColor(accentHex, THEME_ACCENT);
  if (safeHex === THEME_ACCENT) {
    return THEME_POPUP_EDGE;
  }
  const { r, g, b } = hexToRgb(safeHex);
  return rgbToHex(r * 0.45, g * 0.45, b * 0.45);
}

export function sanitizeSettings(raw) {
  const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const accentColor = sanitizeHexColor(input.accentColor, DEFAULT_SETTINGS.accentColor);
  let accentMode = input.accentMode === "custom" ? "custom" : "theme";
  if (input.accentMode === undefined && typeof input.accentColor === "string") {
    const parsed = sanitizeHexColor(input.accentColor, "");
    if (parsed && parsed !== THEME_ACCENT) {
      accentMode = "custom";
    }
  }
  return {
    tabRadius: sanitizeRadius(input.tabRadius, DEFAULT_SETTINGS.tabRadius),
    urlbarRadius: sanitizeRadius(input.urlbarRadius, DEFAULT_SETTINGS.urlbarRadius),
    buttonRadius: sanitizeRadius(input.buttonRadius, DEFAULT_SETTINGS.buttonRadius),
    menuRadius: sanitizeRadius(input.menuRadius, DEFAULT_SETTINGS.menuRadius),
    tabShadow: sanitizeBool(input.tabShadow, DEFAULT_SETTINGS.tabShadow),
    tabDensity: sanitizeDensity(input.tabDensity, DEFAULT_SETTINGS.tabDensity),
    tabGap: sanitizeGap(input.tabGap, DEFAULT_SETTINGS.tabGap),
    accentMode,
    accentColor,
    popupEdge: sanitizeBool(input.popupEdge, DEFAULT_SETTINGS.popupEdge)
  };
}

export function encodeSettingsToFragment(settings) {
  const s = sanitizeSettings(settings);
  const params = new URLSearchParams();
  params.set("tab", String(s.tabRadius));
  params.set("urlbar", String(s.urlbarRadius));
  params.set("btn", String(s.buttonRadius));
  params.set("menu", String(s.menuRadius));
  params.set("shadow", s.tabShadow ? "1" : "0");
  params.set("density", s.tabDensity);
  params.set("gap", String(s.tabGap));
  params.set("accentMode", s.accentMode);
  params.set("accent", s.accentColor.slice(1));
  params.set("edge", s.popupEdge ? "1" : "0");
  return `#${params.toString()}`;
}

export function decodeSettingsFromFragment(fragment) {
  if (typeof fragment !== "string") {
    return sanitizeSettings(DEFAULT_SETTINGS);
  }
  const stripped = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  if (!stripped || stripped.length > 512) {
    return sanitizeSettings(DEFAULT_SETTINGS);
  }
  const params = new URLSearchParams(stripped);
  const raw = Object.create(null);

  if (params.has("tab")) raw.tabRadius = params.get("tab");
  if (params.has("urlbar")) raw.urlbarRadius = params.get("urlbar");
  if (params.has("btn")) raw.buttonRadius = params.get("btn");
  if (params.has("menu")) raw.menuRadius = params.get("menu");
  if (params.has("shadow")) raw.tabShadow = params.get("shadow");
  if (params.has("density")) raw.tabDensity = params.get("density");
  if (params.has("gap")) raw.tabGap = params.get("gap");
  if (params.has("accentMode")) raw.accentMode = params.get("accentMode");
  if (params.has("accent")) raw.accentColor = params.get("accent");
  if (params.has("edge")) raw.popupEdge = params.get("edge");

  return sanitizeSettings(raw);
}

function formatPx(n) {
  return n === 0 ? "0px" : `${n}px`;
}

export function generateUserChromeCss(rawSettings = DEFAULT_SETTINGS) {
  const s = sanitizeSettings(rawSettings);
  const sections = [];

  sections.push(
    [
      MARKER_START,
      "/* Generated for iCY//VOiD (OLED) — Firefox / VOiDFOX 164.0a1 (Nova). */",
      "/* Scope: Firefox chrome only (does not alter web page content). */"
    ].join("\n")
  );

  // 1. Tabs radius
  if (s.tabRadius !== "default") {
    const r = formatPx(s.tabRadius);
    const closeR = formatPx(Math.max(0, s.tabRadius - 3));
    sections.push(
      [
        `/* Tabs: selected, inactive, hovered, pinned, grouped, vertical, and split-view (${r}) */`,
        "#tabbrowser-tabs {",
        `  --tab-border-radius: ${r} !important;`,
        `  --arrowscrollbox-scrollicon-border-radius: ${r} !important;`,
        "}",
        "",
        "#tabbrowser-tabs .tab-background,",
        "#tabbrowser-tabs tab-split-view-wrapper,",
        "#tabbrowser-tabs .tab-group-label,",
        "#tabbrowser-tabs .tab-group-label-hover-highlight {",
        `  border-radius: ${r} !important;`,
        `  border-end-start-radius: ${r} !important;`,
        "}",
        "",
        "#tabbrowser-tabs .tab-close-button {",
        `  border-radius: ${closeR} !important;`,
        "}"
      ].join("\n")
    );
  }

  // 2. Tab shadow
  if (!s.tabShadow) {
    sections.push(
      [
        "/* Tab shadow: off (flat tab surface; preserves selection outline, focus, audio & attention) */",
        "#tabbrowser-tabs {",
        "  --tab-box-shadow-selected: none !important;",
        "}",
        "",
        "#tabbrowser-tabs .tab-background:is([selected], [multiselected]) {",
        "  box-shadow: none !important;",
        "}"
      ].join("\n")
    );
  } else {
    sections.push(
      [
        "/* Tab shadow: on */",
        "#tabbrowser-tabs {",
        "  --tab-box-shadow-selected: 0 2px 8px rgba(0, 0, 0, 0.75), 0 0 0 1px color-mix(in srgb, var(--tab-border-color-selected, currentColor) 45%, transparent) !important;",
        "}",
        "",
        "#tabbrowser-tabs .tabbrowser-tab {",
        "  overflow-clip-margin: max(4px, var(--tab-margin-overflow-clip)) !important;",
        "}"
      ].join("\n")
    );
  }

  // 3. Tab height / density
  const heightPx = TAB_DENSITY_PX[s.tabDensity];
  if (heightPx !== null) {
    sections.push(
      [
        `/* Tab height / density: ${s.tabDensity} (${heightPx}px) */`,
        ":root {",
        `  --tab-min-height: ${heightPx}px !important;`,
        "}"
      ].join("\n")
    );
  }

  // 4. Gap between tabs
  if (s.tabGap !== "default") {
    const half = s.tabGap / 2;
    const halfCss = half === 0 ? "0px" : `${half}px`;
    sections.push(
      [
        `/* Gap between tabs: ${s.tabGap}px (horizontal and vertical) */`,
        '#tabbrowser-tabs[orient="horizontal"] {',
        `  --tab-margin-overflow-clip: ${halfCss} !important;`,
        "}",
        "",
        '#tabbrowser-tabs[orient="vertical"] {',
        `  --tab-margin-block: ${halfCss} !important;`,
        "}"
      ].join("\n")
    );
  }

  // 5. Address bar, URL dropdown, and search bar
  if (s.urlbarRadius !== "default") {
    const r = formatPx(s.urlbarRadius);
    const innerR = formatPx(Math.max(0, s.urlbarRadius - 2));
    sections.push(
      [
        `/* Address bar, URL dropdown, and search bar (${r}) */`,
        "#urlbar,",
        "#searchbar,",
        "#searchbar-new,",
        ".urlbar,",
        ".urlbarView {",
        `  --urlbar-border-radius: ${r} !important;`,
        `  --urlbarview-border-radius: ${r} !important;`,
        `  --urlbar-background-border-radius: ${r} !important;`,
        `  --urlbar-background-border-top-radius-open: ${r} !important;`,
        `  --urlbar-inner-border-radius: ${innerR} !important;`,
        `  --urlbarview-row-border-radius: ${r} !important;`,
        `  --urlbarview-rich-search-suggestion-icon-border-radius: ${innerR} !important;`,
        "}"
      ].join("\n")
    );
  }

  // 6. Toolbar, bookmark, sidebar, and window control buttons
  if (s.buttonRadius !== "default") {
    const r = formatPx(s.buttonRadius);
    sections.push(
      [
        `/* Toolbar, bookmark, and window buttons (${r}) */`,
        "#nav-bar,",
        "#PersonalToolbar,",
        "#TabsToolbar > toolbarbutton,",
        "#TabsToolbar .toolbarbutton-1,",
        "#sidebar-main toolbarbutton,",
        ".titlebar-buttonbox {",
        `  --toolbarbutton-border-radius: ${r} !important;`,
        `  --button-border-radius: ${r} !important;`,
        "}",
        "",
        ".titlebar-button > .toolbarbutton-icon {",
        `  border-radius: ${r} !important;`,
        "}"
      ].join("\n")
    );
  }

  // 7. Context menus, app menu, arrow panels, and bookmark popups
  if (s.menuRadius !== "default") {
    const r = formatPx(s.menuRadius);
    const itemR = formatPx(Math.max(0, s.menuRadius - 2));
    sections.push(
      [
        `/* Context menus, app menu, arrow panels, and bookmark popups (${r}) */`,
        "menupopup,",
        "panel,",
        ".toolbar-menupopup,",
        ".toolbar-menupopup menupopup {",
        `  --popup-border-radius: ${r} !important;`,
        `  --panel-border-radius: ${r} !important;`,
        `  --panel-list-border-radius: ${r} !important;`,
        `  --panel-menuitem-border-radius: ${itemR} !important;`,
        `  --menuitem-border-radius: ${itemR} !important;`,
        `  --autocomplete-row-border-radius: ${itemR} !important;`,
        "}"
      ].join("\n")
    );
  }

  // 8. Custom accent color (only emitted when overriding theme default)
  if (s.accentMode === "custom") {
    const rgb = hexToRgb(s.accentColor);
    const contrastText = relativeLuminance(rgb) > 0.179 ? "#000000" : "#ffffff";
    sections.push(
      [
        `/* Custom accent color (${s.accentColor}) */`,
        ":root[lwtheme] {",
        `  --lwt-tab-line-color: ${s.accentColor} !important;`,
        `  --tab-border-color-selected: ${s.accentColor} !important;`,
        `  --tab-icon-fill-loading: ${s.accentColor} !important;`,
        `  --toolbar-field-border-color-focus: ${s.accentColor} !important;`,
        `  --focus-outline-color: ${s.accentColor} !important;`,
        `  --toolbar-text-color: ${s.accentColor} !important;`,
        `  --lwt-text-color: ${s.accentColor} !important;`,
        `  --toolbar-field-text-color: ${s.accentColor} !important;`,
        `  --toolbar-field-text-color-focus: ${s.accentColor} !important;`,
        `  --toolbarbutton-icon-fill: ${s.accentColor} !important;`,
        `  --urlbarview-background-color-selected: ${s.accentColor} !important;`,
        `  --urlbarview-text-color-selected: ${contrastText} !important;`,
        `  --toolbarbutton-background-color-hover: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18) !important;`,
        `  --toolbarbutton-background-color-active: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.24) !important;`,
        "}"
      ].join("\n")
    );
  }

  // 9. Popup edge
  const edgeHex =
    s.accentMode === "custom" ? derivePopupEdgeColor(s.accentColor) : THEME_POPUP_EDGE;
  if (s.popupEdge) {
    sections.push(
      [
        `/* Popup edge: subtle low-luminance border (${edgeHex}) */`,
        "menupopup,",
        "panel,",
        ".toolbar-menupopup,",
        ".toolbar-menupopup menupopup {",
        `  --panel-border-color: ${edgeHex} !important;`,
        "}",
        "",
        "#urlbar,",
        "#searchbar,",
        "#searchbar-new,",
        ".urlbar {",
        `  --urlbar-background-border-open: 1px solid ${edgeHex} !important;`,
        "}"
      ].join("\n")
    );
  } else {
    sections.push(
      [
        "/* Popup edge: off */",
        "menupopup,",
        "panel,",
        ".toolbar-menupopup,",
        ".toolbar-menupopup menupopup {",
        "  --panel-border-color: #000000 !important;",
        "}",
        "",
        "#urlbar,",
        "#searchbar,",
        "#searchbar-new,",
        ".urlbar {",
        "  --urlbar-background-border-open: 1px solid transparent !important;",
        "}"
      ].join("\n")
    );
  }

  sections.push(MARKER_END);
  return `${sections.join("\n\n")}\n`;
}
