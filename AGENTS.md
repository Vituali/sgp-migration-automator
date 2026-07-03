# AGENTS.md — Nexus SGP (SGP Migration Automator)

Chrome extension (MV3) that automates client migration between SGP instances (`.35` → `.53`).

## Quick start

```bash
npm install
npm run dev          # Vite dev server (port 5173, strict) with hot-reload
npm run build        # prebuild (icons) → format → lint → tsc -b → vite build
npm run build:fast   # tsc -b && vite build (skip format/lint)
npm run format       # biome check --write (format + lint + organize imports)
npm run format:check # biome check (read-only)
npm run lint         # biome ci (strict check, exits nonzero on issues)
npm run knip         # dead code detection
npm run preview      # vite preview
```

Load `dist/` unpacked in `chrome://extensions` (dev mode).  
Zip: `npm run zip:linux` or `npm run zip:windows`.

## Entry points

| File                      | Role                                                                              |
| ------------------------- | --------------------------------------------------------------------------------- |
| `src/content/index.tsx`   | Content script — creates shadow DOM root, renders `<Sidebar>`                     |
| `src/background/index.ts` | Service worker — tab management, fetch proxy, queue orchestration                 |
| `src/main.tsx`            | Popup (`App.tsx`) — settings UI                                                   |
| `public/inject.js`        | Injected into main world — bypasses CSP via `window` events (token-authenticated) |

## Architecture

- **`src/lib/`** never imports React — pure TS + DOM + Chrome API. Sub-dirs: `sgp/` (automation ops), `domHelpers/` (DOM utilities).
- **`content/hooks/`** state orchestration, calls `lib/`. May import React. **`content/components/`** renders only, no logic.
- **`modules/`** feature modules: `migracao/`, `comodato/`, `servicos/`. Each has its own `hooks/`, `components/`, `automation/`, `utils/`.
- **`src/types/`** shared TS types: `migration.ts` (MigrationData, StepId), `messages.ts` (background message protocol), `servicos.ts`.
- **Storage**: always use `src/lib/storage.ts` abstraction, never `chrome.storage.local` directly. Tab-scoped under key `sgp_migration_{tabId}`, auto-cleaned on tab close.
- **Session flags** (debouncing): `src/lib/sessionFlags.ts` — a module-level flags object, NOT window globals (some legacy window flags remain in `src/vite-env.d.ts`).
- **Schemas**: Zod schemas in `src/lib/schemas.ts` — every field uses `.catch()` for resilience.
- **CSS selectors**: centralized in `src/lib/selectors.ts`.
- **Backup**: auto-saved under `sgp_migration_backup_{searchContractId}` on every `updateData`.

## Icon system

Icons use Lucide via a **build-time extraction** approach — `lucide-react` is a devDependency only, never bundled.

### Architecture

| Layer | File | Role |
|-------|------|------|
| Map | `src/lib/Icon.tsx` | `emojiToIcon` record: emoji → kebab-case Lucide name |
| Extractor | `scripts/extract-icons.mjs` | Reads `Icon.tsx`, pulls SVG path data from `node_modules/lucide-react` |
| Runtime | `src/lib/svgIcon.tsx` | Auto-generated — inline SVG `createElement` renderer, only the used icons |
| Consumer | Any `.tsx` file | `<Icon name="🚀" />` — just the emoji |

### Adding a new icon

```ts
// 1. Add to the map in src/lib/Icon.tsx:
"🍦": "ice-cream-cone",

// 2. Use it anywhere:
<Icon name="🍦" size={16} />
```

Then build: the extractor runs automatically on `npm run dev` and `npm run build`.

### Build pipeline

```
npm run dev       → node scripts/extract-icons.mjs && vite (HMR)
npm run build     → prebuild (extract-icons → generate-icons) → format → lint → tsc → vite build
npm run extract-icons  → manual re-extract if needed
npm run build:fast → skip extract (assumes svgIcon.tsx is current)
```

### Naming

Icon names follow Lucide's **kebab-case** convention (e.g. `check-circle-2`, `bar-chart-3`, `scroll-text`). Aliases are resolved automatically by the extractor (e.g. `alert-triangle` → `triangle-alert`).

### What gets bundled

Only the icons present in `emojiToIcon` at build time. To verify which icons are included:

```bash
node scripts/extract-icons.mjs
# Logs: "Extracting 46 icons: rocket, settings, check-circle-2, ..."
```

The full `lucide-react` library is never imported at runtime — the SVG path data is inlined into `src/lib/svgIcon.tsx` as a static JSON-like object with `createElement` rendering.

## Key conventions

- Named exports only (`export const Foo`). No `export default`.
- DOM reads: always guard with `|| ""` or conditional checks.
- Simulation mode (`isSimulationMode`) blocks writes; respect it in automation paths.
- `console.log` is patched in content script to prefix timestamps.
- Before any write operation on Fiberhome OLTs: **400ms delay**.
- TypeScript strict: `strict: true` in `tsconfig.app.json`.

## Known quirks

- **CSP bypass**: `inject.js` bridges main world via custom events (`SGP_CLICK_ELEMENT`, `SGP_SELECT2_SET_VALUE`, `SGP_SELECT2_SET_BY_TEXT`). All carry `sgpToken` for validation.
- **Dev mode**: click version footer 5× in popup to unlock advanced toggles.
- **Keyboard shortcuts**: keys 1-9 click step buttons in shadow DOM sidepanel.
- **Queue orchestration**: global queue stored under `sgp_migration_queue`. Background service worker monitors `sgp_migration_*` storage changes to auto-mark queue items as "concluido full" when status reaches `done`.
- **URL-based automations**: `?ext_search_login=` triggers auto-search on page load. Backend uses autocomplete/fetch proxies for CSP reasons.

## Verification

```bash
npm run format -- --check   # check formatting only
npm run lint                # biome ci
tsc -b --noEmit             # typecheck (included in build:fast)
npx knip                    # dead code detection (entry points in knip.json)
```

This repo has **zero test infrastructure**. No test runner, no test files.

## References

- `claude.md` — bloated Portuguese prose, low signal for agents. Preserved for human devs.
- `.opencode/skills/` — repo-local skills for code review, chrome-extension patterns, frontend design, TypeScript rules, etc.
