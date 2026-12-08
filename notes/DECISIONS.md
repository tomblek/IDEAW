# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-041 (2026-12-08): draw mode steps by the note length and commits once on pointerup** (one undo step).
- **D-040 (2026-12-08): "Fill loop" repeats the selection in a unit of its span rounded up to a whole beat.**
- **D-039 (2026-12-08): scale snap moves the grabbed note to the nearest in-key pitch;** a multi-note drag shifts all by the same semitones.
- **D-038 (2026-12-08): roll-only shortcuts are Alt + physical key** (S scale snap, D draw, G ghosts global; ↑/↓ R I [ ] F need the roll focused).
- **D-037 (2026-12-08): a recorded take commits on stop, quantized, as one undo step;** the grid is fixed at an eighth for now.
- **D-036 (2026-12-08): keys mode is an explicit toggle (Shift+K)** and swallows the piano letters while on.
- **D-035 (2026-12-08): live input is a React-free controller** (`input/`); `ui/shell/RecordButton` types its prop structurally; `app/` joins them.
- **D-034 (2026-12-08): "Fill bass" replaces the target track's notes as one undo step** (selected bass track, else first bass track, else a note track).
- **D-033 (2026-12-08): suggestions are a small rule table** on the previous chord's degree in the key; no Roman numerals.
- **D-032 (2026-12-08): `?` is a placeholder chord slot** (a rest with no error); the lane suggests 3 chords and a click replaces it.
