# Next steps
Updated: 2026-12-08 (Phase 1 wrapped; M1 on `main`)

1. **Phase 2, first wave: streams E (sketchbook) and F (export)**, then G, H, I. Launch from `main` with `create_session` using the PLAN.md kickoff prompt (it now carries the report-back line, D-028). After launching, schedule `send_later` check-ins and integrate without waiting to be asked. E replaces the Sketchbook placeholder and the temporary `localStorage` save (`app/localSave.ts`).
2. **Listening checklist with real speakers** (the cloud has no audio): the six steps in `notes/streams/B-engine.md` § Handoff, the five in `D-shell.md`, plus `C Am F G` and `Dm7 G7 Cmaj7` (`A-chords.md`). Tune preset `volume`s in `src/engine/instruments/presets.ts` if one jumps out. Waits for the user.
3. **Open UI questions for the user:** the chord picker is open by default and takes a third of the screen (default closed?); <kbd>Shift</kbd>+<kbd>C</kbd> to toggle it is proposed (D-023) but not built, and not in PRODUCT.md; the default melody and bass tracks are empty (check against PRODUCT.md defaults).
4. **Integration leftovers to check by hand:** the roll and the global shortcut registry may both handle <kbd>Del</kbd>/<kbd>Ctrl+D</kbd> (C stops propagation); double-click on an empty roll adds then deletes a note; native <kbd>Ctrl+Z</kbd> in the chord textarea can diverge from store history; metronome state is not saved.
5. **Housekeeping:** `ws/*` branches and the four stream sessions are finished; delete the remote branches and archive the sessions when the user says so.

Blocked or waiting on: the listening checks (user). Nothing else.

<!-- Max 7 items, in priority order. Remove items when done; they are recorded in HISTORY.md. Hub-only file. -->
