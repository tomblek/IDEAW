# Next steps
Updated: 2026-12-08 (Phase 2 integrated on `claude/fervent-keller-15euks`; M0–M3 are built)

1. **Land on `main`:** fast-forward `main` to `claude/fervent-keller-15euks` (the hub branch carries F, H, G, I, E and all notes). Waits for the user (the hub does not push to `main` on its own).
2. **Listening checklist with real speakers** (the cloud has no audio): the six steps in `notes/streams/B-engine.md` § Handoff, the five in `D-shell.md`, `C Am F G` and `Dm7 G7 Cmaj7` (`A-chords.md`), plus the new ones: WAV vs live playback (`F-export.md`), keys mode, count-in, MIDI velocity and overdub (`G-input.md`), arp-up, pulse-8 and root-fifth (`H-harmony.md`). Tune preset `volume`s in `src/engine/instruments/presets.ts` if one jumps out.
3. **Open the exported `.mid` in a real DAW** (F5): tempo, meter, one track per sketch track, chords as notes. GM programs are only hints.
4. **Open UI questions for the user:** the chord picker is open by default and takes a third of the screen (default closed?); <kbd>Shift</kbd>+<kbd>C</kbd> to toggle it is proposed (D-023) but not built; the default melody and bass tracks are empty (check against PRODUCT.md defaults); two new sketches get identical names.
5. **Known leftovers:** the record count-in switches Click off afterwards, and metronome state isn't saved (move it into the store); the record quantize grid is fixed at an eighth (wire it to the roll snap); ghosts ignore chord-track mute and tint every octave; the roll and the global shortcut registry may both handle <kbd>Del</kbd>/<kbd>Ctrl+D</kbd>; native <kbd>Ctrl+Z</kbd> in the chord textarea can diverge from store history; two tabs on one sketch: last write wins; "WAV file" label wraps in the Export menu.
6. **Phase 3 backlog** (docs/PLAN.md § Backlog): drums, sampled piano, swing/humanize, A/B variations, share by URL, PWA, tap tempo, velocity lane, random idea generator, quick switcher. Promote to a stream when wanted.
7. **Housekeeping:** the `ws/*` branches and the nine finished stream sessions can be deleted and archived when the user says so.

Blocked or waiting on: the user (items 1–4).
