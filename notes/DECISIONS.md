# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-056 (2026-12-08): the chord textarea's Ctrl/⌘ Z / Shift Z / Y go to the store's history.**
- **D-055 (2026-12-08): idea generator** = one diatonic chord per bar plus a two-bar phrase, chord tones on strong beats, C4–C6 (spec §8).
- **D-054 (2026-12-08): Shift I rolls an idea** (chords + melody in one undo step, never starts playback); Shift+click rerolls the melody only.
- **D-053 (2026-12-08): the velocity lane is off by default** (`ideaw.velocityLane`, Alt V); roll handlers call `preventDefault`.
- **D-052 (2026-12-08): chord-tone ghosts reach ±12 semitones around C5 (melody) or C2 (bass)** and hide while the chord track is muted.
- **D-051 (2026-12-08): velocity drag is relative and moves the whole selection as a group,** clamped at 1 and 127.
- **D-050 (2026-12-08): the metronome state lives in `ui/common`** (`ideaw.metronome`); the input reads `getMetronome`.
- **D-049 (2026-12-08): a tap-tempo session is one undo step** that closes after a 2 s pause.
- **D-048 (2026-12-08): the chord picker starts closed; Shift+C toggles it** (a saved preference still wins).
- **D-047 (2026-12-08): Phase 3 = quick wins** (J, K, L), no contract change; drums, swing, A/B, share, PWA stay in the backlog.
