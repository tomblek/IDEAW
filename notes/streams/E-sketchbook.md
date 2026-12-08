# Stream E: Sketchbook
Branch: ws/e-sketchbook · Started: 2026-12-08 · Status: merged (2026-12-08; decisions folded into D-042..D-046)

## Checklist
- [x] `sketchbook` API per ARCHITECTURE §4.5 on `idb-keyval`; `migrate()` on load; remembers the last-opened sketch.
- [x] `startAutosave` (debounce 500 ms, flush on `visibilitychange`/`pagehide`); a one-time import of the M0 `localStorage` sketch.
- [x] Sketchbook panel: list (name, key, BPM, "edited 3 min ago"), open, new (Alt N), duplicate as a variation, rename, delete with undo-toast.
- [x] JSON export of one sketch or all, and JSON import (validate + migrate).
- [x] Tests: persistence against `fake-indexeddb`; e2e for F4 (edit, reload, same state).

## Log
- 2026-12-08: `src/persistence/`: `sketchbook` (one IndexedDB store, keys `sketch:<id>` and `meta:lastOpened`; `list` skips damaged records), `autosave` (`createAutosave` with `flush()`, `startAutosave` per the contract), `boot` (`bootSketchbook`: opens the right sketch, saves, starts autosave), `legacy` (M0 localStorage import), `pending` (see decisions), `transfer` (JSON bundle), `service` (what the panel gets).
- 2026-12-08: `ui/sketchbook`: panel with list, New (Alt N), Import, Export all; per-row rename, variation, export, delete (hover or focus shows the row actions); a 7 s toast with Undo after a delete. Talks to storage only through `SketchbookProvider` (ui/* may not import persistence, D-020).
- 2026-12-08: tests: `sketchbook.test.ts` (fake-indexeddb), `autosave.test.ts`, `boot.test.ts`, `transfer.test.ts`, `format.test.ts`; e2e `tests/e2e/sketchbook.spec.ts` (F4 reload, Alt N and reopen, variation/rename/delete/undo, JSON round trip and a bad file).
- 2026-12-08: `pnpm check`, `pnpm test:e2e` (31) and `pnpm build` green on top of `origin/main` (d62971b).

## Proposed decisions (the hub numbers them at merge)
- Closing the tab writes a synchronous `localStorage` copy (`ideaw:pending-sketch`) next to the IndexedDB write; the next boot uses it if it is newer. Why: an IndexedDB write started in `pagehide` lost the race with a reload in e2e (the edit was gone); a localStorage write is synchronous. Removed after the IndexedDB write succeeds. Rejected: waiting for the debounce (loses the last 500 ms), `beforeunload` prompts.
- Startup is async: `main.tsx` awaits `bootSketchbook` before the first render, and renders with `flushSync`. Why: no flash of a default sketch; `flushSync` installs the shortcut listeners before the first paint (otherwise an early key press could be lost; seen as e2e flakes). Rejected: render first, swap the sketch later (flash, and undo history would need clearing).
- Imported sketches whose id already exists get a new id; they never overwrite. Why: import must not lose work (principle 5).
- Delete removes at once and keeps the sketch in memory for the undo toast (7 s); undo writes it back. Why: no tombstones in storage. Closing the tab inside the 7 s makes the delete final.
- Opening a sketch clears undo history (it is `loadSketch`, D-004-style); history is per session, not per sketch.

## Contract change requests
- DONE as isolated `contract:` commits (hub-owned paths), cherry-pick them to `main` first:
  1. `contract: boot persistence in main.tsx…` edits `src/app/main.tsx` (await `bootSketchbook`, provide `SketchbookProvider`), deletes `src/app/localSave.ts` and its test.
  2. `contract: render synchronously…` edits `src/app/main.tsx` (`flushSync`).
  3. `contract: allow fake-indexeddb…` edits `tests/architecture.test.ts` (the package list for `persistence`, tests use it per PLAN.md).
  No change to `model`, `store`, any exported type or `App.tsx`.
- Small edits to other streams' e2e files (not in E's paths, tests only): `chords`, `f3-pianoroll`, `m1-integration`, `smoke` specs now wait for `app-layout` after `goto`, because boot is async. `shell.spec` already did.

## Handoff / known issues
- API additions beyond §4.5, all additive: `sketchbook.setLastOpened(id)`, `bootSketchbook`, `loadInitialSketch`, `createAutosave` (returns `{flush, stop}`), `createSketchbookService`, JSON helpers.
- `window.__ideaw` is set before nothing: tests must wait for `app-layout` before reading it (boot is async, a few ms).
- Renaming the open sketch goes through `setSketchProps` (one undo step, bumps `updatedAt`); renaming another sketch writes straight to storage and keeps its `updatedAt`.
- Sketch names are not required to be unique. The panel list is capped at 220 px and scrolls.
- Not done (not in the checklist): sync across tabs (two tabs editing the same sketch: last write wins), storage quota warnings, a persisted metronome flag.
- Listening check: none (no audio change).
