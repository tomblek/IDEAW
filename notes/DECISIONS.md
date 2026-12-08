# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-028 (2026-12-08): the hub watches its streams.** Streams report `READY TO MERGE`/`BLOCKED` to `@parent`; the hub also polls with `send_later` and integrates on its own.
- **D-027 (2026-12-08): chord blocks align to the roll via `--roll-gutter`** (44px = 56px key gutter − 12px lane padding); guarded by an e2e test.
- **D-026 (2026-12-08): features register their own shortcuts** with `useShortcut`, matched on `KeyboardEvent.code`; per-track colours are `--track-1..6`.
- **D-025 (2026-12-08): the roll's view state is a hand-rolled store; a drag commits once on pointerup** (one undo step, one engine rebuild).
- **D-024 (2026-12-08): engine note-offs land one tick early; live edits go through `reconcile`;** lead/bass are mono on note tracks, poly on chord tracks.
- **D-023 (2026-12-08): picker semantics** (append / replace / ⌫ removes with its holds); voicing range is relative to the centre pitch. Shift+C is proposed, not built.
- **D-022 (2026-12-08): chords can also be clicked in; the picker writes into the chord text.** Text stays the only stored form (D-006).
- **D-021 (2026-12-08): ≤6 tracks (was 4).** Still ≤1 chord track; track-select shortcuts are 1–6.
- **D-020 (2026-12-08): UI features talk only through `ui/common`.** Engine hooks/types and a focus registry live there; no feature imports another.
- **D-019 (2026-12-08): chords are letters, never key-relative.** No Roman numerals; the key doesn't affect parsing, spelling or voicing.
