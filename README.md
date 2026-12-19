# Jolly Blocks 1.0

**Stack. Clear. Smile.**

An offline-first, family-friendly 2D falling-block puzzle Progressive Web App (PWA) built with React, TypeScript, Vite, HTML5 Canvas 2D, IndexedDB, and Web Audio API.

- **Repository**: [victorunique/jolly-blocks](https://github.com/victorunique/jolly-blocks)
- **Production Domain**: `https://jolly-blocks.maxithome.com`
- **Version**: `1.0` (`package.json`: `1.0.0`)
- **UI Language**: British English (`en-GB`)

---

## Project Background

Jolly Blocks is designed for immediate play in any modern browser - mobile-first, with full keyboard, mouse, touch button, and board gesture support. Multiple family members can share one browser using distinct nicknames, with per-difficulty local leaderboards, one protected active saved game with explicit replacement confirmation, original synthesised music and sound effects, and full offline play via a versioned Service Worker. There are no accounts, ads, telemetry, remote fonts, or backend services.

---

## Architecture Overview

```text
React Screens & DOM Controls  -->  Input Adapters (Keyboard, Pointers, Gestures)
                                           |
LogicalClock (1 ms steps, 100 ms cap)  --> GameController  -->  Pure TS Engine (src/game/)
                                           |
                 +-------------------------+-------------------------+
                 |                         |                         |
            Canvas 2D                 Web Audio                IndexedDB Adapter
       (src/rendering/)             (src/audio/)                (src/storage/)
```

### Modules

- `src/game/` - Pure, deterministic TypeScript game rules (zero DOM/React/storage imports): 9x20 model (9x18 visible + 2 hidden rows), 8 original pieces (`Pair`, `Dash`, `Bend`, `Tile`, `Step`, `Hook`, `Pocket`, `Bridge`), seeded xorshift32 + Fisher-Yates 8-piece bag, 10-offset wall/floor kicks, 8-reset lock delay, 160 ms clear animation, and exact scoring with `Number.MAX_SAFE_INTEGER` saturation.
- `src/runtime/` - `LogicalClock`, `GameController`, `UiStore` (`useSyncExternalStore`), and lifecycle auto-pause listeners (`visibilitychange`, `blur`, `orientationchange`, `pagehide`).
- `src/input/` - `RepeatController` (150 ms DAS / 55 ms ARR, token-bound), `KeyboardAdapter` (standalone Shift Hold, OS repeat ignored), and `BoardGestureRecogniser` (8 px / 220 ms tap rotate, 12 px / 1.25x axis lock, cell-width horizontal drag and soft drop, multi-touch cancel).
- `src/rendering/` - DPR-capped (`<= 2`) Canvas 2D renderer with cached rounded tile sprites, dashed purple landing guide, and reduced-motion static clear highlights.
- `src/storage/` - Native IndexedDB (`jolly-blocks`, `schemaVersion: 1`, `rulesVersion: 1`) with single-writer `ownerId`/`epoch`/`revision` guards, `BroadcastChannel` takeover notifications, atomic `finalise` transaction, runtime payload validation with corruption isolation, Unicode NFC nickname normalisation, top-100 retention / top-20 display, and automatic in-memory fallback.
- `src/audio/` - Web Audio API mixer with gesture-driven unlock, separate Music (35%) and SFX (45%) buses, 70 ms move throttle, 6-voice limit with clear/game-over priority, and single-track pause/resume safety.
- `src/pwa/` - Custom `injectManifest` Service Worker (`/sw.js`) with versioned `jolly-blocks-shell-<buildId>` caches, MIME validation, `PROBE(buildId)` offline readiness check, and safe non-interrupting updates.

---

## Design Principles

- **Playful Modern** fixed warm-cream light theme (`#FFF5E7` background, `#F3E9F8` board, `#382C50` ink, `#6950BC` brand purple, `#F57668` coral primary, `#FFD05A` marigold highlight). No Dark/Light mode toggle.
- **Zero-friction entry**: Play immediately as `Player` on `Normal`, or switch nickname and difficulty (`Easy`, `Normal`, `Hard`, `Expert`).
- **Accessibility**: WCAG 2.2 contrast targets, visible focus rings, keyboard-navigable dialogs with Cancel default focus, polite `aria-live` event announcements, and `prefers-reduced-motion` + manual Reduce motion support.
- **Strict Quality**: TypeScript `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`, zero-warning ESLint (complexity <= 10, max 30 lines per function), >= 90% test coverage, >= 85% StrykerJS mutation score, and strict bundle budgets (<= 250 KiB initial gzipped JS+CSS, <= 3 MiB precache).

---

## Setup & Build Instructions

Requires Node.js LTS (see `.node-version`: `22`) and `npm`.

```bash
# Install exact locked dependencies
npm ci

# Start local development server (no production SW registered)
npm run dev

# Static analysis & typechecking
npm run typecheck
npm run lint

# Production build (typecheck -> vite build -> asset check -> budget check)
npm run build

# Preview production build locally on http://127.0.0.1:4173
npm run preview
```

To regenerate the original icons (`public/icons/`) and original synthesised audio files (`public/audio/`):

```bash
node scripts/generate-assets.mjs
```

---

## Testing Instructions

```bash
# Unit & integration tests (Vitest + fake-indexeddb)
npm run test

# Unit & integration tests with coverage report (>= 90% threshold)
npm run test:coverage

# Mutation testing (StrykerJS, >= 85% threshold)
npm run test:mutation

# Cross-browser Playwright E2E tests against production preview
npm run preview
# In a second terminal:
npm run test:e2e
```

---

## Deployment (Cloudflare Pages Native Git Integration)

This repository intentionally contains **no GitHub Actions** (`.github/workflows/`), no backend, and no Cloudflare Functions/Workers.

1. In the Cloudflare Dashboard, open **Workers & Pages -> Create -> Pages -> Connect to Git** and select `victorunique/jolly-blocks`.
2. Configure the build settings:
   - **Production branch**: `main`
   - **Framework preset**: `React (Vite)` (or None with manual values below)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: `/`
   - **Node version**: reads `.node-version` (`22`) automatically.
3. Attach custom domain **`jolly-blocks.maxithome.com`** under **Custom domains** in the Cloudflare Pages project.
4. Security and cache headers are automatically served from `public/_headers` (copied into `dist/_headers`).

### Rollback

If a production release exhibits a critical defect, pause merges to `main` and use **Cloudflare Pages -> Deployments -> Rollback** to restore the previous known-good production deployment, then revert or fix `main`. Never force-clear player browser storage as a routine recovery step.

---

## Asset Provenance & Credits

All visual assets (brand mark, piece geometry, help diagrams, PWA PNG icons) and all audio assets (`public/audio/music-sunny-stack.v1.wav` and 12 `sfx-*.v1.wav` files) are 100% original assets generated reproducibly by `scripts/generate-assets.mjs` for the Jolly Blocks project (MIT). Typography uses the device's local rounded/system sans-serif stack with zero external font requests.

---

## Known Limitations

- Scores, settings, and the active saved game are stored locally in the current browser origin (`jolly-blocks.maxithome.com`) and do not sync across devices or browsers.
- Preview deployments (`*.pages.dev`) and the custom domain (`jolly-blocks.maxithome.com`) have isolated browser storage partitions.
- Real-time spatial gameplay remains visual; screen-reader support covers menus, HUD stats, controls, and milestone announcements.
