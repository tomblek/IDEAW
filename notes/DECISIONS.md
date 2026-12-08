# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-020 (2026-12-08): UI features talk only through `ui/common`.** Engine hooks/types and a focus registry live there; no feature imports another.
- **D-019 (2026-12-08): chords are letters, never key-relative.** No Roman numerals; the key doesn't affect parsing, spelling or voicing.
- **D-018 (2026-12-08): memory layout.** CLAUDE.md = brief, docs/ = stable references, notes/ = session memory (hub only); streams write notes/streams/<ID>.md.
- **D-017 (2026-12-08): ≤4 tracks, ≤1 chord track.** One clear harmonic context; use Bake for a second chord layer.
- **D-013 (2026-12-08): contract-first parallel worktrees.** Serial M0 lands the contracts, then streams own folders; contract changes go in as isolated `contract:` commits.
- **D-010 (2026-12-08): the engine rebuilds the full schedule on every change.** No diffing; sketches are tiny.
- **D-009 (2026-12-08): SVG piano roll + rAF playhead.** Playhead position is never in React state.
- **D-008 (2026-12-08): integer ticks, PPQ 480.** Beat = quarter note; 4/4 and 3/4 only.
- **D-007 (2026-12-08): zustand + snapshot undo.** Cap 100; gestures grouped; chord-text edits coalesced.
- **D-006 (2026-12-08): chord text is the source of truth.** Notes are derived; Bake for hand edits.
