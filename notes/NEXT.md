# Next steps
Updated: 2026-12-08

1. **Merge into `main`** (only the user merges). Use `claude/lucid-pasteur-xtmnt3`: it holds M0, the track-cap change (D-021, a `contract:` commit) and the chord-picker docs (D-022). `claude/nifty-goldberg-tx32ri` is M0 only. Streams must branch from `main` after this merge.
2. **Confirm CI**: `.github/workflows/ci.yml` is written but has never run on GitHub. The first run should be green.
3. **Listening check of the Tone stub** (`pnpm dev`, press Space; a person has to hear it, the cloud container has no audio): is `C Am F G` audible and not harsh?
4. **Start Phase 1**: streams A, B, C and D in parallel sessions using the kickoff prompt in docs/PLAN.md § How to run a stream. Stream A now also builds the chord picker (D-022), as its last item.

Blocked or waiting on: the user (items 1 and 3).

<!-- Max 7 items, in priority order. Remove items when done; they are recorded in HISTORY.md. Hub-only file. -->
