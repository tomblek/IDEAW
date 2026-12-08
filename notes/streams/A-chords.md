# Stream A: Chords (theory + chord lane)
Branch: ws/a-chords · Started: 2026-12-08 · Status: in progress

## Checklist
- [x] Tokenizer and parser per spec §1–§3 and §5 (free/bar mode, holds, rests, `%`, comments, slash chords, alias table → `tonal`).
- [x] Errors with `src` ranges; never throws; an invalid slot becomes a rest.
- [x] `voiceProgression` per spec §6 rules 1–5 (`block` pattern only).
- [x] `renderChordTrack`: parse, voice, loop-fill or truncate, deterministic ids, memoized on `(text, voicing, beatsPerBar, lengthBars)` (not the key, D-019).
- [x] Table-driven tests: every example in spec §7 (1–13) plus the voicing fixtures, extended with 7th, slash and extended chords.
- [x] Key independence test (D-019).
- [ ] `ChordLane` UI: monospace text input with inline error underlines (overlay) and a tooltip message; chord blocks row aligned to `store.view`; "loop is N bars, progression is M: extend?" hint; Bake button.
- [ ] Voicing controls: octave −/+ and a bass on/off toggle.
- [ ] Chord picker (D-022), last.
- [ ] The picker only edits text: pure splice helper + tests.
- [ ] Propose a shortcut to show or hide the picker (below).
- [ ] Shortcut target (D-020): `registerFocusTarget('chords', …)` stays working.

## Log
- 2026-12-08: theory done (parser, voicing, render, tests; 91 theory tests). Spec clarified (§2 tokenizing, §6 rules 1 and 3, extra fixtures).

## Proposed decisions (the hub numbers them at merge)
- Voicing range is relative to the center pitch (center −11 … +20), not fixed [F3, C6]. Why: with a fixed range the octave control would only move chord 1. Rejected: fixed range.

## Contract change requests
- none

## Handoff / known issues
- Listening check of the default progression `C Am F G` (and `Dm7 G7 Cmaj7`) is still owed by the user; the cloud container has no audio.
