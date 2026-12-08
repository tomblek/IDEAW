# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-031 (2026-12-08): MIDI export includes muted tracks; WAV honours mute/solo.**
- **D-030 (2026-12-08): WAV bounces schedule absolute seconds in an `OfflineAudioContext`** (no Transport replay; 1/2/4 loops + 2 s tail).
- **D-029 (2026-12-08): `ui/shell` may import `io`.** The Export menu is the one UI edge into it.
- **D-028 (2026-12-08): the hub watches its streams.** Streams report `READY TO MERGE`/`BLOCKED` to `@parent`; the hub also polls with `send_later` and integrates on its own.
- **D-027 (2026-12-08): chord blocks align to the roll via `--roll-gutter`** (44px = 56px key gutter − 12px lane padding); guarded by an e2e test.
- **D-026 (2026-12-08): features register their own shortcuts** with `useShortcut`, matched on `KeyboardEvent.code`; per-track colours are `--track-1..6`.
- **D-025 (2026-12-08): the roll's view state is a hand-rolled store; a drag commits once on pointerup** (one undo step, one engine rebuild).
- **D-024 (2026-12-08): engine note-offs land one tick early; live edits go through `reconcile`;** lead/bass are mono on note tracks, poly on chord tracks.
- **D-023 (2026-12-08): picker semantics** (append / replace / ⌫ removes with its holds); voicing range is relative to the centre pitch. Shift+C is proposed, not built.
- **D-022 (2026-12-08): chords can also be clicked in; the picker writes into the chord text.** Text stays the only stored form (D-006).
