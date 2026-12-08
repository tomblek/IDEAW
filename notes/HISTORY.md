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

## 2026-12-08: M0 Foundation built
- Did: Vite + React + TS (strict, `noUncheckedIndexedAccess`, `@/` alias), pnpm, Biome, Vitest, Playwright, CI workflow. `src/model` (contract types, constants, factories, time, pure ops, `migrate`),
  `src/theory` (real `scalePitchClasses`/`pitchName`/`pitchClassName`; naive free-mode triad stub per D-019), `src/engine` (types, pure `buildSchedule`, fake engine, Tone stub with one PolySynth),
  `src/store` (zustand, `createAppStore`, minimal snapshot history), `src/ui/*` placeholders in each owner's folder, `src/app` (wiring, temporary localStorage save, `?engine=fake`),
  `tests/architecture.test.ts` (import rules) and `tests/e2e/smoke.spec.ts` (6 flows).
- Verified: `pnpm check` (types, lint, 50 unit tests), `pnpm build` and `pnpm test:e2e` (6 tests) all pass. The real Tone engine was driven in headless Chromium: locked → playing → stopped via the Play button and Space, no console errors.
- Not verified: sound (no audio in the container, so nothing was listened to); the CI workflow has not run on GitHub.
- Decided: D-020 (UI features talk only through `ui/common`, with a focus registry for shortcuts). The architecture test caught the first violation and the code was fixed instead of loosening the rule.
- Notes: installed versions are newer majors than the docs assumed (TypeScript 7, Vite 8, Vitest 5, Biome 2.6, React 19.3, Tone 15); all worked without changes except small Tone typing fixes. Biome excludes `*.md`.
  The M0 stub history has no gesture grouping or chord-text coalescing yet (stream D, as planned); `beginGesture`/`endGesture` are no-ops.
- State at end: M0 is code-complete on `claude/nifty-goldberg-tx32ri`; waiting on the M0 gate review.

## 2026-12-08: Phase 1 kicked off
Hub started four parallel cloud sessions from `main` (3aa6152), one per stream, using the PLAN.md kickoff prompt:
A Chords → `ws/a-chords`, B Engine → `ws/b-engine`, C Piano roll → `ws/c-pianoroll`, D Shell → `ws/d-shell`.
Status board and NEXT updated. Streams push to their own branch and do not open PRs; the hub merges.

## 2026-12-08: Phase 1 streams A–D built, integrated and landed on `main` (M1)
All four cloud sessions finished in about 8 minutes and reported "ready to merge". Hub merged them into one branch (D first, because of its
`contract:` commit; then A, B, C; no conflicts). Combined result: `pnpm check` green (205 unit tests), e2e 27 green, build ok.
One integration bug found only in the combination: stream A's e2e counted track-list buttons (now 22 with D's rows) → counts `track-N` rows, as D did in smoke.
One layout gap found by screenshot: chord blocks were 44px left of the roll's bars (`--roll-gutter` unset) → token added in `ui/common/theme.css`, guarded by `tests/e2e/m1-integration.spec.ts`.
Stream notes: notes/streams/{A-chords,B-engine,C-pianoroll,D-shell}.md. Proposed decisions are not yet numbered (see NEXT item 3). Listening checks still owed by the user.

Wrap-up (same day): proposed decisions numbered D-023…D-027 in docs/DECISION-LOG.md; D-028 records the process lesson (the hub got no notification when the streams
finished cleanly and sat idle until the user asked). PLAN.md status board and Phase 1 checklists ticked; the kickoff prompt now ends with a `READY TO MERGE`/`BLOCKED`
report sent to `@parent`. Stream A's session did later send a message to the hub, so child→hub `send_message` works. Landed on `main` as a fast-forward.
Not done: the listening checklist (needs a person), Shift+C picker shortcut, empty default melody/bass (see NEXT).

## 2026-12-08: Phase 2 kicked off (all five streams at once)
User asked for a working product ASAP with no review, so E, F, G, H and I all launched in parallel from `main` (35b6a48) instead of the planned two-then-three.
Branches `ws/e-sketchbook`, `ws/f-export`, `ws/g-input`, `ws/h-harmony`, `ws/i-melody`; a `send_later` check-in every 5 minutes; the hub integrates on its own on `claude/fervent-keller-15euks`.
- F Export finished first (about 4 minutes), with a `contract:` commit (`ui/shell` may import `io`). Integrated on scratch branch `integ/phase2`: check green (214 unit tests), e2e 31 green, build ok, Export menu looked at in a screenshot.
  Cosmetic only: the menu's "WAV file" label wraps to two lines. D-029..D-031.
- H Harmony helpers (about 4 minutes): patterns, auto-bass ("Fill bass"), `?` suggestions. Integrated on top of F: check green (248 unit tests), e2e 34 green, build ok, screenshot shows the pattern selector,
  bass style and Fill bass in the chord lane. No integration fixes. D-032..D-034. Listening checks owed: arp-up and pulse-8 on `C Am F G`, root-fifth against the bass preset.
- G Live input (about 5 minutes): keys mode, Web MIDI, recording with count-in, Rec/Keys/MIDI controls. Its `contract:` wiring commit (App.tsx, main.tsx, TransportBar `children`) merged cleanly with F's TransportBar change.
  On top of F+H: check green (285 unit tests), e2e 36 green, build ok, screenshot shows Rec, Keys, the MIDI picker and Export in the transport bar. D-035..D-037.
  Known: the count-in switches Click off afterwards; the quantize grid is fixed at an eighth. Listening checks owed (keys mode, count-in, MIDI velocity, overdub).
- I Melody helpers (about 6 minutes): chord-tone ghosts, scale snap, selection tools, draw mode, length presets, all in the roll's one toolbar row. No contract change; it added `tests/e2e/i-melody.spec.ts` outside its paths (accepted).
  On top of F+H+G: check green (313 unit tests), e2e 40 green, build ok, screenshot shows the ghosts tinted per chord and the new toolbar. D-038..D-041.
  Known: ghosts ignore the chord track's mute and tint every octave; the roll's old hint tooltip is stale; selection keys need the roll focused. No velocity tools.
- E Sketchbook (about 14 minutes, the last): IndexedDB sketchbook, autosave, JSON import/export, panel (list, New/Alt N, variation, rename, delete with undo toast); async boot. It had three `contract:` commits (main.tsx boot, `flushSync`, `fake-indexeddb` in the architecture test).
  Integration: `main.tsx` conflicted with G's `createInput` wiring (resolved by hand: both kept, `<App record={input} />` inside `SketchbookProvider`); `harmony.spec` and `i-melody.spec` got the `app-layout` wait that E added to the older specs.
  Combined result: check green (340 unit tests), e2e 44 green (88 with `--repeat-each=2`), build ok, screenshot with the real engine: no console errors, Alt N adds a sketch to the panel. D-042..D-046.
- Phase 2 done: all five streams are on `claude/fervent-keller-15euks` (not on `main`). The listening checks and landing on `main` are the user's.

## 2026-12-08: Phase 2 landed on `main`
User said "No checks at this time. Fast fwd": the listening checks were skipped (still owed, NEXT item 1) and `main` was fast-forwarded from 35b6a48 to the hub branch `claude/fervent-keller-15euks` (28 commits: F, H, G, I, E, their `contract:` commits and notes).
Last verified on the hub branch before landing: check green (340 unit tests), build ok, e2e 44 green.

## 2026-12-08: Phase 3 planned
User said "Phase 3" and chose "Quick wins + leftovers" and a picker that starts closed (D-047, D-048). Three streams instead of the four first sketched, because the leftovers went to the stream that owns each folder:
J Quick capture (tap tempo, Ctrl/⌘K switcher, metronome state, registry, names, label), K Velocity (lane, roll leftovers, `getRollGrid`), L Ideas (generator, picker default, textarea undo).
No contract change. Hub wires `getGrid` and `getMetronome` in `main.tsx` at integration. Plan in docs/PLAN.md § Phase 3, stream files in `notes/streams/`.

## 2026-12-08: Phase 3 streams J, K, L built and integrated (M4)
Three cloud sessions started from the plan commit (`aab5a93`), each rebased on the hub branch. All finished in about 5 to 10 minutes. Integrated on scratch branch `integ/phase3`, one at a time.
- J Quick capture (`ws/j-quick`): tap tempo (`T`, `Tap` button, pure `tapTempo`), `Ctrl/⌘ K` sketch switcher, metronome state in `ui/common` (remembered), `getMetronome` replaces `metronomeAfterCountIn`, registry ignores `defaultPrevented`, `(2)` suffix for same-name new sketches, Export menu label no longer wraps. D-049, D-050.
  Hub wiring: `createInput({ getMetronome })`, and the e2e it had left as `fixme` ("Click stays on through a count-in") was enabled; it passed.
- K Velocity (`ws/k-velocity`): velocity lane (off by default, `Alt V`, relative group drag), ghosts follow chord mute and reach ±12 semitones, roll handlers call `preventDefault`, `getRollGrid()`. D-051..D-053. Hub wiring: `createInput({ getGrid: getRollGrid })`.
- L Ideas (`ws/l-ideas`): `generateIdea`/`generateMotif` (spec §8, seeded), `Idea` button and `Shift I` (`Shift`+click rerolls only the melody), chord picker closed by default with `Shift C`, textarea undo/redo through the store; `chords.spec.ts` opens the picker first. D-054..D-056.
- Combined result: `pnpm check` green (413 unit tests), `pnpm build` ok, e2e 56 green. A screenshot with the real engine shows no console errors; the picker is closed, `Tap` and `Idea` are in place, a rolled idea fills the roll, the velocity lane is on, and the `Ctrl K` switcher opens.
- No contract change and no merge conflicts. PRODUCT.md got the new shortcuts, the helpers list and the closed picker.
- Not on `main` yet; the listening checks and landing are the user's. Listening checks owed are in NEXT item 2.
