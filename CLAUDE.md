# IDEAW: an idea sketchpad DAW

A personal, browser-based mini-DAW for catching musical ideas fast: type a chord progression, draw a melody
in a simple piano roll, loop it, keep it, export it to a real DAW. A sketchpad, not a production tool.
One user, local-first, no backend. **Status:** M0–M3 are built (all nine streams merged on `claude/fervent-keller-15euks`); waiting on the user to land it on `main` and run the listening checks (see notes below).

## Product principles (ranked; the higher one wins a conflict)
1. **Capture beats polish.** Hearing the idea fast matters more than sound quality.
2. **Sound in seconds.** Open → loop playing in under 10 s. New sketches come pre-filled and play on Space.
3. **Small on purpose.** ≤6 MIDI tracks, built-in synths, one loop. Mixing, sound design and arrangement belong in the real DAW.
4. **Text is an instrument.** Chords are typed (`| Dm7 G7 | Cmaj7 |`), or clicked in with the chord picker, which writes the same text. If typing beats clicking, offer text.
5. **Never lose an idea.** Autosave every change, undo everything, one-click export.
6. **Keyboard first.** Every common action has a shortcut.
7. **Graduate ideas out.** Every sketch exports cleanly (MIDI per track, WAV).

Before adding anything, ask: *does it make sketching faster?* If it doesn't, it goes to the backlog in docs/PLAN.md, not into code.

## Where things live
| Path | Holds | Read it when |
|---|---|---|
| `docs/PRODUCT.md` | summary, scope in/out, flows F1–F6, layout, defaults, shortcuts | changing behavior or scope |
| `docs/ARCHITECTURE.md` | stack, import rules, **contracts** (types/APIs), time, undo, testing | writing code |
| `docs/PLAN.md` | milestones, streams, ownership, merge rules, checklists, backlog | starting or merging a stream |
| `docs/DECISION-LOG.md` | permanent numbered decisions (D-0xx) with why and what was rejected | before revisiting any choice |
| `docs/specs/chord-text.md` | chord grammar, voicing rules, test fixtures | chord or theory work |
| `notes/` | session memory: NEXT, recent DECISIONS, HISTORY; `streams/<ID>.md` per stream | every session (auto-loaded below) |

## Code layout (`src/`, created in M0)
```
app/         composition root; the only place modules are wired together
model/       CONTRACT: Sketch/Track/Note types, PPQ=480, factories, pure ops, migrations
theory/      chord text → events → voiced notes, scales (pure; the only importer of `tonal`)
engine/      AudioEngine interface + Tone.js impl + fake (the only importer of `tone`)
store/       zustand: sketch doc, selection, shared timeline view, actions, undo history
persistence/ IndexedDB sketchbook + autosave · io/ MIDI/WAV export · input/ keyboard + Web MIDI
ui/<feature>/ common, shell, tracks, chords, pianoroll, sketchbook (CSS Modules next to components)
tests/e2e/   Playwright flows; unit tests sit next to their source as *.test.ts
```
Import rules (full table in ARCHITECTURE §3, enforced by `tests/architecture.test.ts`): import a module only through its `index.ts`;
UI features never import each other; `model`/`theory` stay pure; the playhead never goes into React state.

## Strategy: contract-first, parallel worktrees (D-013)
- **M0** (serial) lands the contracts plus stubs and placeholder UI. Then **streams** A–I run in parallel worktrees, each owning its folders (docs/PLAN.md § Ownership).
- **Hub vs. stream:** the hub session works on `main`: it merges, owns `model/`, `app/`, deps, CI and `docs/`, and is the only one that edits `notes/*.md`.
  A stream session writes only its owned paths plus `notes/streams/<ID>.md`.
- **Contract change** (types, interfaces, deps, App.tsx): make one isolated `contract:` commit, stop and tell the user. It lands on `main` first.
- **`main` is always green:** `pnpm check` and `pnpm test:e2e` pass after a rebase before anything merges.

## Stack and commands
TypeScript strict · React · Vite · pnpm · zustand · Tone.js · tonal · idb-keyval · @tonejs/midi · Vitest · Playwright · Biome. Target: desktop Chrome.
`pnpm dev` · `pnpm check` (types + lint + unit tests) · `pnpm test:e2e` · `pnpm build`. Add `?engine=fake` to the URL for a silent engine.

## Working style (D-015; change freely)
- Ask before big changes: contracts, new deps, scope, deleting work. Otherwise just do it and say what changed.
- Keep explanations brief, with the why for non-obvious choices.
- Musical correctness is tested, not assumed: write the expected notes as a test (see the spec fixtures). Sound changes also get a listening check (docs/PLAN.md).

## Current state (loaded every session)
@notes/NEXT.md
@notes/DECISIONS.md

Full history: notes/HISTORY.md (append-only; read it only when you need background).

## Session routine
- **Start:** in two lines, say where things stand and the first next step. On a stream branch (`ws/*`), read `notes/streams/<ID>.md` first.
- **When a decision is made:** add a full entry to `docs/DECISION-LOG.md` (next D-number) and one line to `notes/DECISIONS.md` (keep 10).
  In a stream, put it under "Proposed decisions" in the stream file instead; the hub numbers it at merge.
- **"wrap up"** (or before clear/compact). Hub: append a dated entry to notes/HISTORY.md, refresh notes/NEXT.md (max 7), trim notes/DECISIONS.md to 10.
  Stream: update the stream file's checklist, log, status and handoff notes.
