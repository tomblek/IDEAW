# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-048 (2026-12-08): the chord picker starts closed; Shift+C toggles it** (a saved preference still wins).
- **D-047 (2026-12-08): Phase 3 = quick wins** (tap tempo, Ctrl/⌘K switcher, velocity lane, idea generator + leftovers) as streams J, K, L; no contract change; drums, swing, A/B, share, PWA stay in the backlog.
- **D-046 (2026-12-08): opening a sketch clears the undo history** (history is per session, not per sketch).
- **D-045 (2026-12-08): delete is immediate and undoable for 7 s from memory;** closing the tab inside the 7 s makes it final.
- **D-044 (2026-12-08): an imported sketch with an existing id gets a new id;** import never overwrites.
- **D-043 (2026-12-08): startup is async** (`main.tsx` awaits `bootSketchbook`, renders with `flushSync`); e2e waits for `app-layout`.
- **D-042 (2026-12-08): closing the tab also writes a synchronous `localStorage` copy** that the next boot prefers if newer.
- **D-041 (2026-12-08): draw mode steps by the note length and commits once on pointerup** (one undo step).
- **D-040 (2026-12-08): "Fill loop" repeats the selection in a unit of its span rounded up to a whole beat.**
- **D-039 (2026-12-08): scale snap moves the grabbed note to the nearest in-key pitch;** a multi-note drag shifts all by the same semitones.
