# History
Oldest first. Append new entries at the bottom; never rewrite old ones. Hub-only file (streams log in notes/streams/).

## 2026-12-08: Project kickoff and plan
- Did: turned an empty repo into a planned project. Wrote CLAUDE.md (brief, principles, layout, strategy, session routine);
  docs/PRODUCT.md (summary, 7 ranked principles, v1 scope in/out, core flows F1–F6, screen layout, default sketch, shortcuts);
  docs/ARCHITECTURE.md (stack, module map, import rules, contracts for model/theory/engine/store/persistence, time model, undo, testing);
  docs/PLAN.md (milestones M0–M3, streams 0 and A–I with owned paths and checklists, merge rules, worktree how-to, listening checklist, risks, backlog);
  docs/specs/chord-text.md (chord text grammar, voicing rules, 16 test fixtures); docs/DECISION-LOG.md (D-001–D-018); notes/ tracking files.
- Decided: D-001 to D-018 (see docs/DECISION-LOG.md). The working-style defaults (D-015) were chosen without an interview and are open to change.
- State at end: plan only, no code. Waiting on the user's review, then M0 Foundation.

## 2026-12-08: `main` created
- Did: created `main` from the kickoff commit (96a8be7) and pushed it, so stream worktrees can branch from `main`.
- State at end: plan on `main`; waiting on the user's plan review, then M0 Foundation.

## 2026-12-08: Chords are letters (D-019)
- Did: the user asked for chords to be letter names, not key-specific. Removed Roman numerals everywhere (spec §4 is now "Letters only", fixtures 13–16 replaced by one rejection fixture, stream H item, PRODUCT, ARCHITECTURE, CLAUDE.md);
  `parseProgression` no longer takes the key, and `renderChordTrack` is no longer memoized on it; added a key-independence test to stream A.
- Decided: D-019. This also settles the open numeral-convention question.
- State at end: plan updated on the hub branch; next is M0 Foundation.
