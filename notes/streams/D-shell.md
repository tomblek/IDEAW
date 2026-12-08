# Stream D: Shell (layout, transport, tracks, undo)
Branch: ws/d-shell · Started: 2026-12-08 · Status: ready to merge

## Checklist
- [x] Visual direction first: theme tokens and the look of one track row and the transport (the `frontend-design` skill is not installed in this container, so the direction was set by hand; see Log).
- [x] `AppLayout` per the PRODUCT.md screen layout.
- [x] `TransportBar`: play/stop (unlock on first click), BPM (number + drag), meter, loop length, key, metronome, sketch name (inline rename).
- [x] `TrackList`: select, rename, instrument, volume, M/S, add track, remove.
- [x] Shortcut registry (one keydown listener, ignored in text inputs except Esc) with the PRODUCT.md table wired for existing actions.
- [x] `store/history.ts`: gesture grouping, `setChordText` coalescing (1 s, same track), cap 100, `canUndo`/`canRedo`, fully unit-tested.
- [x] Shared primitives in `ui/common`: Button, Toggle, Slider, Select, NumberDrag, icons.

## Log
- 2026-12-08: read docs; set the visual direction by hand (warm graphite panels, recessed LCD readouts, one amber signal colour, a muted hue per track `--track-1..6`, `trackColor(i)`); screenshots at 2x checked.
- 2026-12-08: `ui/common` gained Toggle, Slider, Select, NumberDrag, InlineText, Icons, `trackColor`, and the shortcut registry (`registerShortcut`, `useShortcut(combo, run, {inInput, repeat})`, `installShortcutListener`). Existing exports are unchanged (Button only gained a `ghost` variant).
- 2026-12-08: shell: AppLayout (installs the one keydown listener), TransportBar (play, BPM type/drag, meter, loop, key, click, undo/redo buttons, inline rename), ShellShortcuts (undo/redo, C). tracks: select, rename (double-click), instrument, volume, M/S, add, remove; 1-6, M, S shortcuts.
- 2026-12-08: `store/history.ts`: gestures and coalescing (`push(before, {coalesce})`, `beginGesture/endGesture`, injectable clock), 100 cap. Wired into the store by one isolated `contract:` commit (see below). Tests: `history.test.ts`, `history.store.test.ts`, `shortcuts.test.ts`, e2e `tests/e2e/shell.spec.ts`.
- 2026-12-08: edited `tests/e2e/smoke.spec.ts` (one line): the track-count assertion counted buttons in the track list; it now counts `track-N` rows.

## Proposed decisions (the hub numbers them at merge)
- Shortcuts live in `ui/common/shortcuts.ts`, one `window` keydown listener, matched on `KeyboardEvent.code` (so Alt+1 works on a Mac); each feature registers its own via `useShortcut`. Why: D-020 forbids features importing each other; the shell owns the listener, not the bindings. Rejected: a shell-owned table of all shortcuts (would import every feature's actions).
- Per-track colours are theme tokens `--track-1..6` (D-021 sizes). Why: a track is recognisable in the list, and the piano roll can tint notes to match.
- Clicking a track row's controls also selects that track. Why: faster, and M/S on the selected track stays consistent.

## Contract change requests
- DONE as an isolated commit, no API change: `contract: wire store gestures and setChordText coalescing to history`. It edits `src/store/index.ts` (not in stream D's owned paths): `beginGesture/endGesture` now call history, and `setChordText` passes `coalesce: chords:<trackId>`. Cherry-pick it to `main` first; the other streams then rebase.

## Handoff / known issues
- Listening checks for the user (no audio in the cloud container): (1) Play, then drag BPM: tempo follows without a glitch; (2) Meter 3/4 and loop length change: the loop re-sizes, no stuck notes; (3) Mute/Solo/volume/instrument per track audibly change that track; (4) Click (K) gives a metronome with an accent on beat 1; (5) first Play click starts audio at once (unlock).
- Native Ctrl+Z inside the chord textarea is the browser's own undo (the app shortcut is ignored in text inputs, per PRODUCT.md) and can diverge from the store history. Stream A may want to handle it in the chord input.
- Key tonic uses `pitchClassName` (sharps or flats as the theory stub spells them).
- The metronome on/off lives in `TransportBar` React state (not saved, not in the sketch); it resets to off on reload.
- Streams C/G/F/H register their shortcuts with `useShortcut`; `Esc` inside inputs blurs by default.
- The layout has `min-width: 960px` (desktop Chrome only).
