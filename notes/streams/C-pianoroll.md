# Stream C: Piano roll
Branch: ws/c-pianoroll · Started: 2026-12-08 · Status: ready to merge

## Checklist
- [x] Pure geometry module (tick↔x, pitch↔y, snap, hit-testing body vs. right-edge handle), unit-tested
- [x] SVG rendering (D-009): key gutter, rows (black keys shaded, in-key highlighted), bar/beat/grid lines, notes, loop-end marker, dimmed notes past the loop
- [x] Interactions: click empty = add (last length, default snap) + audition; drag body = move; drag edge = resize; click = select; Shift-click = toggle; rubber-band select; double-click or Del = delete
- [x] Keys: ↑↓ (⇧ octave), ←→ nudge, Ctrl/⌘ D duplicate, Ctrl/⌘ A select all
- [x] Snap selector (1/4, 1/8, 1/16, 1/8T); horizontal zoom via store.view; vertical scroll (melody ≈ C5, bass ≈ C2)
- [x] beginGesture/endGesture around every drag
- [x] Playhead: rAF loop on engine.getPositionTicks(), one element moved directly
- [x] Local view state (`viewState.ts`): selection, snap, vertical scroll, last note length
- [x] e2e F3 (add, move, resize, delete, undo); 200-note perf check; screenshot look check

## Log
- 2026-12-08: started from `main` (3aa6152). Built geometry (+18 unit tests), `viewState.ts`, SVG `PianoRoll`, e2e `tests/e2e/f3-pianoroll.spec.ts` (5 tests). `pnpm check` and `pnpm test:e2e` green. Screenshot checked: in-key rows, gutter, loop-end marker, selection look right.
- Perf: 200 notes cost the same as 1 per pointer move (~20 ms/move, all Playwright round trip). Drags preview locally and commit once on pointerup, so the store, engine rebuild (D-010) and history see one change per drag.

## Proposed decisions (the hub numbers them at merge)
- **Piano-roll view state is a hand-rolled external store (`useSyncExternalStore`), not zustand.** Why: `tests/architecture.test.ts` allows `zustand` only in `store/`. Rejected: adding it to the allow table (contract change for a 40-line store).
- **A drag commits once on pointerup (inside begin/endGesture), previewing locally meanwhile.** Why: one undo step and one engine rebuild per drag, even before stream D finishes gestures. Rejected: calling `updateNotes` on every pointermove.

## Contract change requests
- none

## Handoff / known issues
- **Outside my owned paths:** I added `tests/e2e/f3-pianoroll.spec.ts` (new file, no conflicts) because "F3 passes in e2e" needs it. Hub: confirm that's fine.
- **Layout contract for the chord lane:** the roll's timeline starts after a `GUTTER_W = 56` px key gutter (exported from `ui/pianoroll/geometry.ts`, not public). For bars to line up, the chord lane needs the same left offset; it reads `store.view` (`pxPerBeat`, `scrollTick`) as the roll does. The roll writes `view` on zoom (slider, Ctrl+wheel) and horizontal scroll (Shift+wheel).
- **Shortcuts live on the roll itself** (focus the scroll area, which pointerdown does): Del/⌫, ↑↓ (⇧ octave), ←→ nudge, Ctrl/⌘ D, Ctrl/⌘ A, Esc. Alt+1–4 (snap) is a window listener ignoring text inputs. Stream D's global registry may also bind Del/Ctrl+D; the roll calls `stopPropagation` on the keys it handles, but the hub should check for double handling at integration.
- Double-click on empty space adds a note and then deletes it (first click adds, second hits the new note). Acceptable for now.
- Undo asserted only via `actions.undo()` on the store; per-gesture steps work because each drag is one `updateNotes`.
- Not done (not in checklist): velocity editing, auto-scroll of the view during playback, touch.
