# iCY//VOiD (OLED)

Source for the personal Firefox static theme used by VOiDFOX, plus an offline `userChrome.css` customizer for square Firefox chrome. It keeps Firefox chrome pitch black (`#000000`) and uses icy blue (`#1793d1`) for text, icons, progress, and focus accents (with `#66d9ff` for attention indicators and `#0d4f73` for subtle popup borders).

## Current status

- AMO version `1.3.0` is signed, approved, and installed in VOiDFOX.
- The Gecko add-on ID remains `{bb99798d-c9d5-4426-97ed-7a730b62bd15}` so `1.4.0` updates the existing AMO listing in place instead of creating a separate add-on.
- `1.4.0` adds `strict_min_version: "100.0"`, removes the unused `tab_background_separator` key, brightens `icons_attention` to `#66d9ff`, adds a subtle `#0d4f73` `popup_border`, aligns `sidebar_highlight` / `sidebar_highlight_text` with `popup_highlight`, and adjusts `button_background_active` alpha to `0.24` so text and icons maintain WCAG AA contrast.

## Square chrome CSS and offline customizer

Static WebExtension themes cannot change Firefox's corner radii, shadows, or tab spacing. This repository provides:

- **Ready-made square stylesheet**: `chrome/userChrome.css` — squares tabs (selected, inactive, hovered, pinned, grouped, vertical, and split-view), address bar and dropdown, search bar, toolbar/bookmark buttons, context menus, app menu, and arrow panels for Firefox / VOiDFOX 164+ (Nova), while preserving selected-tab outlines, keyboard focus rings, and audio/attention indicators.
- **Offline settings page**: `customizer/index.html` — a self-contained static page that works directly from `file://` or any static host with no external requests. Preview settings on a mock browser window, adjust corner radii per surface (or leave any surface on Firefox default), toggle tab shadows, tab density, tab gap, accent color, and popup edges, and copy or download the generated `userChrome.css`.
  - Hosted copies: <https://syntos.net/icy-void> and <https://sudodemon.github.io/icy-void-oled-firefox/customizer/> (GitHub Pages, served from `main`).

Both `chrome/userChrome.css` and `customizer/index.html` are generated from the single source `scripts/chrome-css-generator.mjs` via `node scripts/sync-customizer.mjs`. None of these files are packaged into the AMO add-on ZIP, which is built strictly from `src/`.

### Installing `userChrome.css`

1. Open `about:support` in Firefox and click **Open Directory** (or **Open Folder**) next to **Profile Directory**.
2. Create a `chrome/` folder inside the profile directory if it does not exist, and place `userChrome.css` inside it. If you already have a `chrome/userChrome.css`, merge the generated block into your existing file rather than overwriting it (keeping any `@import` or `@namespace` rules at the top).
3. Open `about:config`, search for `toolkit.legacyUserProfileCustomizations.stylesheets`, and set it to `true`.
4. Restart Firefox.

Note that Firefox updates can change internal chrome CSS variables or selectors and require regenerating `userChrome.css`.

## Setup and checks

Requires Node.js `^20.19.0 || ^22.13.0 || >=24`.

```bash
cd ~/Projects/icy-void-oled
npm ci
npm run check
npm run lint
npm run package
```

- `npm run check` runs `scripts/check-theme.mjs` (manifest allowlist, version sync, color & WCAG contrast validation, `src/` cleanliness) and `node --test tests/*.test.mjs` (including customizer single-source sync and sanitization tests).
- `npm run lint` runs `npm run check` followed by `web-ext lint --source-dir src`.
- `npm run package` runs `npm run lint` and writes an unsigned AMO submission ZIP under `web-ext-artifacts/` containing only `manifest.json`. A normal persistent Firefox installation still requires Mozilla signing.

## Test in VOiDFOX

For a temporary theme test in the current profile:

1. Open `about:debugging#/runtime/this-firefox`.
2. Choose **Load Temporary Add-on**.
3. Select `~/Projects/icy-void-oled/src/manifest.json`.

The temporary add-on lasts until Firefox restarts. To test in a disposable profile instead, point `web-ext` at VOiDFOX:

```bash
npm run dev -- --firefox="$HOME/voidfox/app/firefox"
```

## Release path

1. Run `npm run package` (which runs `npm run lint` and `npm run check` first).
2. Upload the generated `1.4.0` ZIP as a new version of the existing `iCY//VOiD (OLED)` AMO theme.
3. Let AMO sign the package, then update Firefox to the signed version.
4. Keep the VOiDFOX build policy pointed at the existing `icy-void-oled` AMO slug; it will pick up the signed update without a build-script change.

Publishing is intentionally separate from local development because it changes the public AMO listing.
