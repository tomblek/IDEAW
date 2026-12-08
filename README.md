# IDEAW

**Idea + DAW**: a tiny browser sketchpad for musical ideas. Type chords (`| Dm7 G7 | Cmaj7 |`),
draw a melody in a simple piano roll, loop it, keep it, and export MIDI/WAV to your real DAW.

Status: M0 Foundation built (skeleton, contracts, stubs); the parallel streams start after the M0 gate review.

```bash
pnpm install
pnpm dev          # http://localhost:5173 (add ?engine=fake for a silent engine)
pnpm check        # types + lint + unit tests
pnpm test:e2e     # Playwright smoke tests
pnpm build
```

- What and why: [docs/PRODUCT.md](docs/PRODUCT.md)
- How it's built: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Build plan and workstreams: [docs/PLAN.md](docs/PLAN.md)
- Decisions: [docs/DECISION-LOG.md](docs/DECISION-LOG.md)
