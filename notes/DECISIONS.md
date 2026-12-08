# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-037 (2026-12-08): a recorded take commits on stop, quantized, as one undo step;** the grid is fixed at an eighth for now.
- **D-036 (2026-12-08): keys mode is an explicit toggle (Shift+K)** and swallows the piano letters while on.
- **D-035 (2026-12-08): live input is a React-free controller** (`input/`); `ui/shell/RecordButton` types its prop structurally; `app/` joins them.
- **D-034 (2026-12-08): "Fill bass" replaces the target track's notes as one undo step** (selected bass track, else first bass track, else a note track).
- **D-033 (2026-12-08): suggestions are a small rule table** on the previous chord's degree in the key; no Roman numerals.
- **D-032 (2026-12-08): `?` is a placeholder chord slot** (a rest with no error); the lane suggests 3 chords and a click replaces it.
- **D-031 (2026-12-08): MIDI export includes muted tracks; WAV honours mute/solo.**
- **D-030 (2026-12-08): WAV bounces schedule absolute seconds in an `OfflineAudioContext`** (no Transport replay; 1/2/4 loops + 2 s tail).
- **D-029 (2026-12-08): `ui/shell` may import `io`.** The Export menu is the one UI edge into it.
- **D-028 (2026-12-08): the hub watches its streams.** Streams report `READY TO MERGE`/`BLOCKED` to `@parent`; the hub also polls with `send_later` and integrates on its own.
