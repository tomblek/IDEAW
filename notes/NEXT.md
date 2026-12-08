# Next steps
Updated: 2026-12-08 (A–D built and integrated)

1. **Land M1 on `main`** (needs your go-ahead): `claude/cool-fermi-eb2yy1` holds `main` + merges of `ws/d-shell`, `ws/a-chords`, `ws/b-engine`, `ws/c-pianoroll` + one integration commit. `pnpm check`, `pnpm test:e2e` (27) and `pnpm build` are green there. Stream D's `contract:` commit (`a788a51`, store → history wiring, no API change) is inside it; review it first.
2. **Listening checklist with real speakers** (the cloud has no audio): the six steps in `notes/streams/B-engine.md` § Handoff, the five in `D-shell.md`, plus `C Am F G` and `Dm7 G7 Cmaj7` from `A-chords.md`. Tune preset `volume`s in `src/engine/instruments/presets.ts` if one jumps out.
3. **Number the streams' proposed decisions** in `docs/DECISION-LOG.md` / `notes/DECISIONS.md` (A: picker semantics, Shift+C shortcut, relative voicing range; B: note-off one tick early, live-edit `reconcile`, mono/poly, no `releaseAll`; C: hand-rolled view store, commit-on-pointerup drag; D: shortcuts by `KeyboardEvent.code`, per-track colour tokens). Add Shift+C to PRODUCT.md if accepted.
4. **Integration leftovers**: roll and global registry may both handle Del/Ctrl+D (C stops propagation; check by hand); double-click on empty roll adds then deletes a note; native Ctrl+Z in the chord textarea can diverge from store history; metronome state is not saved; the chord picker is open by default and takes a third of the screen (decide: default closed?); the default melody and bass tracks are empty.
5. **Then Phase 2**: E sketchbook and F export first (they protect ideas), then G, H, I (docs/PLAN.md § Phase 2).

Blocked or waiting on: your go-ahead to land on `main`, and the listening checks.

<!-- Max 7 items, in priority order. Remove items when done; they are recorded in HISTORY.md. Hub-only file. -->
