# Next steps
Updated: 2026-12-08 (Phase 3 planned: streams J, K, L; D-047, D-048)

1. **Phase 3 in flight** (docs/PLAN.md § Phase 3): J Quick capture (`ws/j-quick`), K Velocity (`ws/k-velocity`), L Ideas (`ws/l-ideas`), started from the hub branch. The hub checks in every ~5 min, integrates on a scratch branch, wires `main.tsx` (`getGrid`, `getMetronome`), updates PRODUCT.md, then reports.
2. **Listening checklist with real speakers** (the cloud has no audio; still owed): the six steps in `notes/streams/B-engine.md` § Handoff, the five in `D-shell.md`, `C Am F G` and `Dm7 G7 Cmaj7` (`A-chords.md`), WAV vs live playback (`F-export.md`), keys mode, count-in, MIDI velocity and overdub (`G-input.md`), arp-up, pulse-8 and root-fifth (`H-harmony.md`); after Phase 3 also rolled ideas, the count-in with Click on, and velocity changes. Tune preset `volume`s in `src/engine/instruments/presets.ts` if one jumps out.
3. **Open the exported `.mid` in a real DAW** (F5): tempo, meter, one track per sketch track, chords as notes. GM programs are only hints.
4. **Open UI questions left for the user:** the default melody and bass tracks are empty (this matches PRODUCT.md; say if new sketches should start with notes).
5. **Not in Phase 3** (backlog): two tabs on one sketch (last write wins), drums, swing/humanize, A/B variations, share by URL, PWA, sampled piano, touch layout.
6. **Housekeeping:** `claude/fervent-keller-15euks` and the Phase 2 `ws/*` branches are merged into `main` and can be deleted, and the nine finished stream sessions archived, when the user says so.

Blocked or waiting on: the user (items 2–4); landing Phase 3 on `main` after integration.
