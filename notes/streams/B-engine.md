# Stream B: Engine (audio)
Branch: ws/b-engine · Started: 2026-12-08 · Status: in progress

## Checklist
- [ ] Pure `buildSchedule(sketch)`: note tracks plus `renderChordTrack` for chord tracks, mute/solo logic, notes clipped to the loop. Fully unit-tested.
- [ ] `createToneEngine()` implementing every `AudioEngine` method except `renderOffline` (stub it; stream F may finish it).
- [ ] Transport: `Tone.Transport.PPQ = 480`, BPM from the sketch, loop `[0, loopTicks)`, play from start, stop releases everything.
- [ ] Live `setSketch` while playing (ARCHITECTURE §6): no stop, no stuck notes, edits heard within one bar.
- [ ] Per-track `Tone.Channel` (volume/mute/solo), master limiter.
- [ ] 5 instrument presets (`keys`, `pad`, `pluck`, `lead`, `bass`) as factories, tuned to sound pleasant by default.
- [ ] Metronome (accent on beat 1), `previewNote`, `startNote`/`stopNote`, `getPositionTicks`, state events.
- [ ] `?debug=engine` dev page or panel: buttons to play each preset and a test pattern.

## Log
- 2026-12-08: started; read contracts, planning pure layer first.

## Proposed decisions (the hub numbers them at merge)
- (none yet)

## Contract change requests
- none

## Handoff
(listening checks etc. filled in at the end)
