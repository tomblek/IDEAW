# Next steps
Updated: 2026-12-09 (Phase 3: + chords from melody, D-050; PLAN § Phase 3)

1. **Turn on GitHub Pages:** repo Settings → Pages → Source: "GitHub Actions". The page goes live on the next push to `main` (`.github/workflows/pages.yml`). Then open it once, so the offline shell caches, and check the install prompt.
2. **Phase 3 items that need a yes:** drum track and A/B variations (both change `model/types.ts`, a `contract:` change); swing/humanize (a listening check first). Velocity lane, touch layout and the sampled piano are not started.
3. **Listening checklist with real speakers** (still owed from Phase 2; see `notes/streams/*.md`), plus the new Phase 3 sound: the random idea's chords and motif, tap tempo at 60 and 180 BPM, and **Chords from melody** (do seed 0 and a few rerolls sound right over real melodies, in major and minor?).
4. **Open the exported `.mid` in a real DAW** (F5): tempo, meter, one track per sketch track, chords as notes.
5. **Open UI questions for the user:** chord picker open by default (a third of the screen); the new Tap and Idea buttons widen the transport bar, check it at 1280 px.
6. **Known leftovers:** record count-in switches Click off afterwards; metronome state isn't saved; ghosts ignore chord-track mute; two tabs on one sketch: last write wins; the share link grows with the sketch (no size warning yet).
7. **Housekeeping:** `claude/fervent-keller-15euks` and the `ws/*` branches are merged and can be deleted when the user says so.

Blocked or waiting on: the user (items 1–5).
