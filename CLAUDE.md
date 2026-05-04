# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

Two-package layout, but **not** an npm workspace — the root `package.json` is a placeholder. Run scripts from inside each package directory.

- `apps/web/` — the working React + Vite + TS + Tailwind v4 app. This is where all current functionality lives.
- `extension/` — Chrome MV3 scaffold (`background/`, `content/`, `popup/`, `blocked/`, `option/`, `shared/`). Every file in here, including `manifest.json`, `package.json`, `vite.config.ts`, and all source `.ts`/`.css`/`.html` files, is currently a 0-byte stub. Treat this as greenfield — there is no build wired up yet.

## Common commands

Run:

- `npm run dev` — Vite dev server
- `npm run build` — `tsc -b && vite build`
- `npm run lint` — `eslint .`
- `npm run preview` — preview the production build

There is no test runner configured. The root `npm test` script just errors out.

## Web app architecture (`apps/web/src/App.tsx`)

The whole app is currently one file. Key invariants worth knowing before editing:

- **Persistence key is date-scoped**: `localStorage["lockin-${todayKey}"]` where `todayKey = new Date().toISOString().slice(0,10)`. Tasks are loaded once on mount from today's key and re-persisted on every `tasks` change. Cross-day state isn't migrated — yesterday's tasks just sit unread in their own key.
- **Overdue → focus → alarm is an automatic chain**. An effect watches `overdueTasks` (tasks with `!done && isPast(end)`) and, if no focus is currently active, sets `focusTaskId` and flips `alarmOn`. Don't introduce another path that sets `focusTaskId` without considering this auto-trigger.
- **Audio loop**: when `alarmOn` flips true, an `Audio` element is constructed inline and `.loop = true`. The cleanup in the effect's return only `pause()`s — it does not null the ref. Browsers may also block autoplay; the `.catch(() => {})` swallows that silently.
- **Escape phrase is hard-coded**: typing exactly `lock in` into the unlock input is the only way out of focus mode short of marking the task done or deleting it. If you change this string, update it in `unlock()` and the placeholder text together.
- **Time comparison is local-clock based**: `isPast(time)` parses `"HH:MM"` against `new Date()` for today. There is no date component, so an end time of `08:00` is "past" all afternoon regardless of which day it was set.

## Stack notes

- React 19 + React DOM 19, with `react-router-dom` and `zustand` already in deps but not yet imported anywhere.
- Tailwind v4 is wired through `@tailwindcss/vite` — there is no `tailwind.config.*`. Styling is done via utility classes directly; `src/index.css` is just `@import "tailwindcss";`.
- TypeScript project refs: `tsconfig.json` → `tsconfig.app.json` + `tsconfig.node.json`. `npm run build` invokes `tsc -b` before Vite.

## Extension work

When implementing the extension under `extension/`, the README's intended layout is `public/manifest.json` + `src/{background,content,popup,blocked,option,shared}`. There's no existing manifest, build config, or shared message protocol to conform to — design it fresh, and decide up front how the extension will read schedule state from the web app (the web app currently only persists to its own `localStorage`, which the extension cannot read directly across origins).