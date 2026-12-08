# Next steps
Updated: 2026-12-08 (Phase 1 kicked off)

1. **Phase 1 is running** (started 2026-12-08): streams A, B, C, D are cloud sessions on `ws/a-chords`, `ws/b-engine`, `ws/c-pianoroll`, `ws/d-shell` (all branched from `main`; tagged `ideaw`/`phase-1`). When one says "ready to merge": rebase on `main`, run `pnpm check` + `pnpm test:e2e`, merge, fold its `notes/streams/<ID>.md` into HISTORY/DECISION-LOG. Stream A builds the chord picker (D-022) last.
2. **M1 integration** once A–D are merged: replace leftover stubs, e2e F1–F3 on the fake engine, listening checklist.
3. **Listening check of the Tone stub** (deferred by the user, assumed fine for now): `pnpm dev`, press Space; is `C Am F G` audible and not harsh? A person with speakers has to do it; the cloud container has no audio. It is also the first row of the M1 listening checklist.

Blocked or waiting on: nothing. The listening check waits for the user.

<!-- Max 7 items, in priority order. Remove items when done; they are recorded in HISTORY.md. Hub-only file. -->
