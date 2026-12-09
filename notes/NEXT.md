# Next steps
Updated: 2026-12-09 (git page live at https://tomblek.github.io/IDEAW/; Phase 3 partly built)

1. **Check the live page** (it loads; the rest is unchecked): Space plays the default loop, a reload keeps the sketch, the install prompt and offline reload work. Redeploys happen on every push to `main`; a hard refresh beats a stale service worker.
2. **Phase 3 items that need a yes:** drum track and A/B variations (both change `model/types.ts`, a `contract:` change); swing/humanize (a listening check first). Velocity lane, touch layout and the sampled piano are not started.
3. **Listening checklist with real speakers** (still owed from Phase 2; see `notes/streams/*.md`), plus the new Phase 3 sound: the random idea's chords and motif, and tap tempo at 60 and 180 BPM.
4. **Open the exported `.mid` in a real DAW** (F5): tempo, meter, one track per sketch track, chords as notes.
5. **Open UI questions for the user:** chord picker open by default (a third of the screen); the new Tap and Idea buttons widen the transport bar, check it at 1280 px.
6. **Known leftovers:** record count-in switches Click off afterwards; metronome state isn't saved; ghosts ignore chord-track mute; two tabs on one sketch: last write wins; the share link grows with the sketch (no size warning yet).
7. **Reconcile `claude/amazing-feynman-wjigg5`** (streams J, K, L integration, 10 commits, not on `main`; overlaps the git-page commit): decide whether to merge it, rebase it, or drop it. Housekeeping: `claude/fervent-keller-15euks` and the `ws/*` branches can be deleted when the user says so.

Blocked or waiting on: the user (items 1–5, 7).
