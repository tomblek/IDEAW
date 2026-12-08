# Next steps
Updated: 2026-12-08 (Phase 3 streams J, K, L integrated on the hub branch; not on `main` yet)

1. **Land Phase 3 on `main`** (the user's call; `main` is still at Phase 2, `c5b3ea4`). The hub branch `claude/amazing-feynman-wjigg5` holds everything and is green: `pnpm check` (413 tests), `pnpm build`, `pnpm test:e2e` (56). It is a plain fast-forward of `main`.
2. **Listening checklist with real speakers** (the cloud has no audio; still owed): the six steps in `notes/streams/B-engine.md` § Handoff, the five in `D-shell.md`, `C Am F G` and `Dm7 G7 Cmaj7` (`A-chords.md`), WAV vs live playback (`F-export.md`), keys mode, count-in, MIDI velocity and overdub (`G-input.md`), arp-up, pulse-8 and root-fifth (`H-harmony.md`); new in Phase 3: the count-in with Click on (the click must continue after the bar) and off, tapping the beat while the loop plays (`J-quick.md`), velocity drags audible on the next loop pass, 1 and 127 not clipped (`K-velocity.md`), and about ten rolled ideas in major, minor and 3/4: singable? are the `two-five` and `minor-7ths` rows too jazzy for the pluck preset? Tune `src/theory/idea.ts` (a test row each) and the preset `volume`s in `src/engine/instruments/presets.ts`.
3. **Open the exported `.mid` in a real DAW** (F5): tempo, meter, one track per sketch track, chords as notes. GM programs are only hints.
4. **Open UI question for the user:** the default melody and bass tracks are empty (this matches PRODUCT.md; say if new sketches should start with notes, for example a rolled idea).
5. **Backlog, not in Phase 3** (docs/PLAN.md § Backlog): two tabs on one sketch (last write wins), drums, swing/humanize, A/B variations, share by URL, PWA, sampled piano, touch layout, a melody-only or chords-only idea reroll variant.
6. **Known small leftovers:** Biome reports 14 warnings (non-blocking, mostly `!` assertions and `innerText` in e2e specs, one CSS selector order in `ExportMenu.module.css`); stacked chord notes overlap in the velocity lane; no sound while dragging a velocity bar.
7. **Housekeeping:** `claude/fervent-keller-15euks`, the `ws/*` branches (A–L), `integ/phase3` and the old scratch branches can be deleted, and the twelve finished stream sessions archived, when the user says so.

Blocked or waiting on: the user (items 1–4).
