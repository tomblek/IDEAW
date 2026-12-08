# Stream B: Engine (audio)
Branch: ws/b-engine · Started: 2026-12-08 · Status: ready to merge (listening checklist pending, needs a person)

## Checklist
- [x] Pure `buildSchedule(sketch)`: note tracks plus `renderChordTrack` for chord tracks, mute/solo logic, notes clipped to the loop. Fully unit-tested.
- [x] `createToneEngine()` implementing every `AudioEngine` method except `renderOffline` (stub it; stream F may finish it).
- [x] Transport: `Tone.Transport.PPQ = 480`, BPM from the sketch, loop `[0, loopTicks)`, play from start, stop releases everything.
- [x] Live `setSketch` while playing (ARCHITECTURE §6): no stop, no stuck notes, edits heard within one bar.
- [x] Per-track `Tone.Channel` (volume/mute/solo), master limiter.
- [x] 5 instrument presets (`keys`, `pad`, `pluck`, `lead`, `bass`) as factories, tuned to sound pleasant by default (levels measured, NOT listened to).
- [x] Metronome (accent on beat 1), `previewNote`, `startNote`/`stopNote`, `getPositionTicks`, state events.
- [x] `?debug=engine` dev page or panel: buttons to play each preset and a test pattern.

## Log
- 2026-12-08: all checklist items built. Layout: `schedule.ts` (pure buildSchedule, isAudible), `events.ts` (pure on/off events, `reconcile` for live edits), `levels.ts` (volume→dB), `instruments/` (presets + mono/poly wrappers), `tone.ts` (engine), `debug.ts` (panel).
- Verified in headless Chromium (scratch scripts, not committed): live edits while playing (mute, delete, add under playhead, instrument swap, track removal, tempo change) leave 0 unreleased voices after stop and a steady voice count across loops; no console errors. Per-preset levels measured with `Tone.Offline`: single-instrument chord peaks -6 to -16 dBFS, RMS -26 to -35; all five at once peaks -9 dBFS before the limiter (-2 dB).
- Channel level uses `volume.rampTo` (30 ms) rather than `Channel.mute`/`solo`, so mute and solo never click; solo/mute logic is the pure `isAudible` (solo wins over mute).

## Proposed decisions (the hub numbers them at merge)
- Note-off events land one tick before a note's end, and notes under 2 ticks after clipping are dropped. Why: back-to-back same-pitch notes (a chord change keeping a tone) and notes ending at the loop end then never depend on transport tie ordering. Rejected: `triggerAttackRelease` per note (breaks mono overlap, cannot reconcile live edits).
- Live edit = `reconcile(held voices, new schedule, transport tick)`: release orphans, attack notes that should already be sounding. Why: no stop, no stuck notes, a note drawn under the playhead is heard at once. Rejected: swap at next bar line (up to a bar of delay, §6 fallback only).
- `lead`/`bass` are mono with glide on note tracks and a small poly synth on a chord track (`InstrumentOptions.polyphonic`). Why: a chord on a mono synth collapses to one note.
- `PolySynth.releaseAll` is not used: it leaves voices flagged active and a later same-pitch release hits the stale entry, leaving the new voice stuck. The wrapper counts voices and releases each one.
- `?debug=engine` is wired inside `createToneEngine` (lazy import), so `app/` needs no change. It uses its own instruments and never touches the transport.

## Contract change requests
- none

## Handoff
Listening checklist (needs speakers; I could only measure levels):
1. `pnpm dev`, press Space: `C Am F G` plays on `keys`; not harsh, no click at the loop seam.
2. `?debug=engine`: audition each preset button and the test pattern. Check balance between presets (measured RMS: keys -30, pad -30, pluck -35 (peaky, fast decay), lead -28, bass -26 dBFS); adjust the `volume` numbers in `engine/instruments/presets.ts` if one jumps out.
3. Edit chords, notes and tempo while playing: changes land within a bar, no stuck notes, no pops.
4. Mute/solo while a pad is sounding: fades in ~30 ms, no click.
5. Metronome on: accent on beat 1 audible but not shrill (click is -24 dB square, 1500/1000 Hz).
6. Preview a note on each instrument (`previewNote`); live notes via `startNote`/`stopNote` for stream G.
Open: `renderOffline` still throws (stream F). Chord tracks on `bass`/`lead` play as poly variants.
