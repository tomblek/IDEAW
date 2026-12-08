# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-022 (2026-12-08): chords can also be clicked in; the picker writes into the chord text.** Text stays the only stored form (D-006), so undo, Bake and export are unchanged.
- **D-021 (2026-12-08): ≤6 tracks (was 4).** Still ≤1 chord track; track-select shortcuts are 1–6.
- **D-020 (2026-12-08): UI features talk only through `ui/common`.** Engine hooks/types and a focus registry live there; no feature imports another.
- **D-019 (2026-12-08): chords are letters, never key-relative.** No Roman numerals; the key doesn't affect parsing, spelling or voicing.
- **D-018 (2026-12-08): memory layout.** CLAUDE.md = brief, docs/ = stable references, notes/ = session memory (hub only); streams write notes/streams/<ID>.md.
- **D-017 (2026-12-08): ≤1 chord track.** One clear harmonic context; use Bake for a second chord layer. (The track cap was raised to 6 by D-021.)
- **D-013 (2026-12-08): contract-first parallel worktrees.** Serial M0 lands the contracts, then streams own folders; contract changes go in as isolated `contract:` commits.
- **D-010 (2026-12-08): the engine rebuilds the full schedule on every change.** No diffing; sketches are tiny.
- **D-009 (2026-12-08): SVG piano roll + rAF playhead.** Playhead position is never in React state.
- **D-008 (2026-12-08): integer ticks, PPQ 480.** Beat = quarter note; 4/4 and 3/4 only.
