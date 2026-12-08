# Next steps
Updated: 2026-12-08

1. **M0 gate (user review)**: read `src/model/types.ts`, `src/engine/types.ts`, `src/theory/index.ts` and the store contract in `src/store/index.ts`. Streams A–D only start once these are accepted, because they build against them.
2. **Merge M0 into `main`**: the work is on `claude/nifty-goldberg-tx32ri`. Only the user merges to `main`.
3. **Confirm CI**: `.github/workflows/ci.yml` is written but has never run on GitHub. The first run should be green.
4. **Listening check of the Tone stub** (`pnpm dev`, press Space; a person has to hear it, the cloud container has no audio): is `C Am F G` audible and not harsh?
5. **Start Phase 1**: streams A, B, C and D in parallel sessions using the kickoff prompt in docs/PLAN.md § How to run a stream.

Blocked or waiting on: the user (items 1, 2 and 4).

<!-- Max 7 items, in priority order. Remove items when done; they are recorded in HISTORY.md. Hub-only file. -->
