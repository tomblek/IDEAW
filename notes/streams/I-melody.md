# Stream I: Melody helpers
Branch: ws/i-melody · Started: 2026-12-08 · Status: ready to merge

## Checklist
- [x] Chord-tone ghosts: rows that are chord tones tint under each chord's span (from `parseProgression` events; chord roots/slash-bass a bit stronger)
- [x] Scale snap toggle: new, drawn and moved notes land on the nearest in-key pitch; ↑/↓ become scale-degree steps while it is on
- [x] Melody tools on a selection: step up/down a scale degree, reverse, invert around the first note, ×2 / ÷2 durations, fill the loop by repeating
- [x] Note length presets (Snap, 1/16, 1/8, 1/4, 1/2, 1/1) and draw mode (click-drag paints notes)
- [x] Tests: pure tool functions (`melodyTools.test.ts`, 26 cases); e2e `tests/e2e/i-melody.spec.ts` (ghosts, scale snap, every tool + undo, draw mode, length preset)

## Log
- 2026-12-08: started from `main` (35b6a48). Pure modules `melodyTools.ts` (scale snap/step, tools) and `chordGhosts.ts`; roll wired up in `PianoRoll.tsx`; view state gained `scaleSnap`, `draw`, `ghosts`. `pnpm check`, `pnpm test:e2e` (31) and `pnpm build` green; no rebase needed (main unchanged).
- Layout: the new controls share the existing toolbar row (compact labels, tooltips carry the long names and shortcuts). A second row cost 30 px and pushed the C stream's 200-note e2e test's target note out of view, so I kept it to one row at 1280 px (it wraps on narrower windows).

## Proposed decisions (the hub numbers them at merge)
- **Roll-only shortcuts use Alt + physical key; view toggles are on the window, selection tools on the focused roll.** Alt S scale snap, Alt D draw, Alt G ghosts (anywhere but a text box); with the roll focused: Alt ↑/↓ scale step, Alt R reverse, Alt I invert, Alt [ / ] halve / double, Alt F fill loop. Why: plain letters are taken (M, S, K, R, C are global) and Alt+digits already mean snap. Rejected: plain letters (collide with mute/solo/record); Shift (collides with octave nudge).
- **Scale snap pulls ties down, applies to the grabbed note only when moving.** A multi-note drag shifts everyone by the same semitones so chords keep their shape. Rejected: snapping each note (breaks intervals).
- **"Fill loop" repeats the selection in a unit of its span rounded up to a whole beat.** Copies starting past the loop are dropped, the last is trimmed. Rejected: whole bars (surprising for a 3-beat motif).
- **Draw mode steps by the note length (preset, else the snap step) and commits once on pointerup** (one undo step), like C's drags.

## Contract change requests
- none

## Handoff / known issues
- **Outside my owned paths:** added `tests/e2e/i-melody.spec.ts` (new file), as C did for F3. Hub: confirm fine.
- **Listening check:** none new for sound, but try by ear: scale snap on, click around out-of-key rows; Fill loop on a 1-bar motif.
- **Not built (not in checklist):** a toggle for the `Shift+C` picker is H/A's; invert/step don't preserve notes past the loop differently; there is no "drum"/velocity tool. Ghosts ignore the chord track's mute state and don't show voicing octaves (all octaves tint).
- Alt shortcuts that act on selection need the roll focused (clicking a note focuses it; clicking a toolbar button moves focus to the button, so press Esc/click the roll again before using keys).
- The `title` tooltip on the track name carries the old "click add · drag move · edge resize · Del delete" hint, which no longer has toolbar room.
- Double-click-adds-then-deletes quirk from C is unchanged; draw mode avoids it (a click adds one note, no double-click handling when empty).
