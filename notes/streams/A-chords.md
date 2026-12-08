# Stream A: Chords (theory + chord lane)
Branch: ws/a-chords · Started: 2026-12-08 · Status: ready to merge

## Checklist
- [x] Tokenizer and parser per spec §1–§3 and §5 (free/bar mode, holds, rests, `%`, comments, slash chords, alias table → `tonal`).
- [x] Errors with `src` ranges; never throws; an invalid slot becomes a rest.
- [x] `voiceProgression` per spec §6 rules 1–5 (`block` pattern only).
- [x] `renderChordTrack`: parse, voice, loop-fill or truncate, deterministic ids, memoized on `(text, voicing, beatsPerBar, lengthBars)` (not the key, D-019).
- [x] Table-driven tests: every example in spec §7 (1–13) plus the voicing fixtures, extended with 7th, slash and extended chords.
- [x] Key independence test (D-019).
- [x] `ChordLane` UI: monospace text input with inline error underlines (overlay) and a tooltip message; chord blocks row aligned to `store.view`; "loop is N bars, progression is M: extend?" hint; Bake button.
- [x] Voicing controls: octave −/+ and a bass on/off toggle.
- [x] Chord picker (D-022), last.
- [x] The picker only edits text: pure splice helper + tests.
- [x] Propose a shortcut to show or hide the picker (below).
- [x] Shortcut target (D-020): `ChordLane` still calls `registerFocusTarget('chords', …)`. Stream D's `C` key wiring is not in this branch, so it isn't e2e-tested here.

## Log
- 2026-12-08: UI done: `ChordText` (mirror overlay with wavy error underlines, hover tooltip, selected-chord highlight), `ChordBlocks` (aligned to `store.view`), voicing controls, extend hint, Bake, `ChordPicker` + pure splice helper `chordText.ts` (17 tests). e2e `tests/e2e/chords.spec.ts` (5 flows). `pnpm check` and `pnpm test:e2e` green.
- 2026-12-08: theory done (parser, voicing, render, tests; 91 theory tests). Spec clarified (§2 tokenizing, §6 rules 1 and 3, extra fixtures).

## Proposed decisions (the hub numbers them at merge)
- Picker shortcut proposal: <kbd>Shift</kbd>+<kbd>C</kbd> shows/hides the picker (the `Pick` button does it today; open/closed is remembered in localStorage `ideaw.chordPicker`). Why: next to `C` (focus the input). Rejected: a bare key (clashes with note entry).
- Picker semantics: a root click appends (free mode: a bar; bar mode: a new `| chord |`) or, with a chord block selected, replaces that chord; ⌫/Delete removes it together with the `-` holds that lengthened it; `%` copies and loop repeats are not editable. Why: one click = one text splice (D-006, D-022).
- Voicing range is relative to the center pitch (center −11 … +20), not fixed [F3, C6]. Why: with a fixed range the octave control would only move chord 1. Rejected: fixed range.

## Contract change requests
- none

## Handoff / known issues
- Added `tests/e2e/chords.spec.ts` (outside the listed ownership, but a new file; no one else edits it).
- The blocks row uses `--roll-gutter` (default 0px) as its left margin: the shell/piano roll should set it to the key column's width so bars line up.
- The `C` key focusing the chord input is stream D's wiring; verify at M1 integration.
- Spec edits: §2 tokenizing (`|` is its own token), §6 clarifications (slash bass with bass off, relative voicing range, voice-count change, tie-break) and extra fixtures.
- Picker roots use sharp names (pitchClassName); type flats by hand.
- Listening check of the default progression `C Am F G` (and `Dm7 G7 Cmaj7`) is still owed by the user; the cloud container has no audio.
