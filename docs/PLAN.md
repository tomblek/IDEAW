# IDEAW — Build plan

Strategy: **contract-first, then parallel worktrees.** One short serial milestone (M0) fixes the contracts
([ARCHITECTURE.md §4](ARCHITECTURE.md#4-contracts-written-in-m0-changing-one-is-a-contract-change)) and ships stubs.
After that, independent **streams** run at the same time, each in its own git worktree and branch, each owning its folders.
A **hub** session on `main` merges streams and keeps the shared notes.

## Status board (hub updates this; streams don't edit it)

| Phase | Stream | Branch | Status |
|---|---|---|---|
| 0 | **0 Foundation** | `claude/nifty-goldberg-tx32ri` | merged to `main` (2026-12-08) |
| 1 | **A Chords** (theory + chord lane) | `ws/a-chords` | merged to `main` (2026-12-08) |
| 1 | **B Engine** (audio) | `ws/b-engine` | merged to `main` (2026-12-08) |
| 1 | **C Piano roll** | `ws/c-pianoroll` | merged to `main` (2026-12-08) |
| 1 | **D Shell** (layout, transport, tracks, undo) | `ws/d-shell` | merged to `main` (2026-12-08) |
| 2 | **E Sketchbook** (persistence) | `ws/e-sketchbook` | merged to the hub branch (2026-12-08) |
| 2 | **F Export** (MIDI, WAV) | `ws/f-export` | merged to the hub branch (2026-12-08) |
| 2 | **G Live input** (keyboard, MIDI, record) | `ws/g-input` | merged to the hub branch (2026-12-08) |
| 2 | **H Harmony helpers** (patterns, auto-bass, suggestions) | `ws/h-harmony` | merged to the hub branch (2026-12-08) |
| 2 | **I Melody helpers** (ghosts, scale snap, tools) | `ws/i-melody` | merged to the hub branch (2026-12-08) |
| 3 | **J Quick capture** (tap tempo, sketch switcher, metronome state, shell leftovers) | `ws/j-quick` | in progress (session_01XCp9Lp2vaVDZUpKjA9NSY5) |
| 3 | **K Velocity** (velocity lane, roll leftovers) | `ws/k-velocity` | in progress (session_01XCp9LoEfjokRgG9pzei68t) |
| 3 | **L Ideas** (random idea generator, chord picker default, chord-text undo) | `ws/l-ideas` | in progress (session_01XCp9Lnmc4deTDP2mEn6etN) |

Statuses: `not started` → `in progress` → `ready to merge` → `merged`, or `blocked on X`.

## Milestones

| M | Name | Demo when done | Streams |
|---|---|---|---|
| **M0** | Foundation | `pnpm dev` shows the layout with placeholders; contracts are reviewed; CI is green | 0 (serial) |
| **M1** | First sound | Flows **F1–F3**: type chords, draw a melody, hear the loop, undo | A, B, C, D (parallel), then integration |
| **M2** | Keep it | Flows **F4–F5**: autosave, sketchbook, MIDI/WAV export | E, F (parallel) |
| **M3** | Faster ideas | Flow **F6**, plus chord patterns, auto-bass, chord-tone ghosts, scale snap | G, H, I (parallel) |
| **M4** | Quick wins | Tap a tempo, jump between sketches with <kbd>Ctrl/⌘ K</kbd>, edit velocities, roll a random idea; the known leftovers are fixed | J, K, L (parallel) |

Phase 2 streams (E–I) are independent of each other and can all start once M1 merges.
For one person reviewing, **run 2–3 streams at a time**: E+F first (protects ideas), then G+H+I.

```
M0 ──┬─ A chords ────┐
     ├─ B engine ────┤
     ├─ C pianoroll ─┼─ M1 integration ──┬─ E sketchbook ─┐
     └─ D shell ─────┘                   ├─ F export ─────┴─ M2
                                         ├─ G input ──────┐
                                         ├─ H harmony ────┼─ M3
                                         └─ I melody ─────┘
```

---

## Ownership (who may write where)

A stream writes **only** inside the paths it owns, plus its own `notes/streams/<ID>.md`. It may *read* and *call* anything,
through public `index.ts` entry points. Once a stream merges, its folders become free for the next phase's owner.

| Stream | Owns (write) |
|---|---|
| 0 | everything (initial skeleton) |
| A | `src/theory/**`, `src/ui/chords/**`, `docs/specs/chord-text.md` |
| B | `src/engine/**` |
| C | `src/ui/pianoroll/**` |
| D | `src/ui/shell/**`, `src/ui/tracks/**`, `src/ui/common/**`, `src/store/history.ts` (+ its tests) |
| E | `src/persistence/**`, `src/ui/sketchbook/**` |
| F | `src/io/**`, `src/engine/offline.ts`, plus the Export menu inside `src/ui/shell/ExportMenu.tsx` |
| G | `src/input/**`, `src/ui/shell/RecordButton.tsx` |
| H | `src/theory/**`, `src/ui/chords/**` |
| I | `src/ui/pianoroll/**` |
| J | `src/ui/shell/**`, `src/ui/sketchbook/**`, `src/ui/common/**`, `src/ui/tracks/**`, `src/input/**` |
| K | `src/ui/pianoroll/**` |
| L | `src/theory/**`, `src/ui/chords/**`, `docs/specs/chord-text.md` |
| Hub only | `src/model/**`, `src/app/**`, `package.json`, the lockfile, CI, `docs/*` (except specs), `notes/*.md` |

Hub-only files change through small **contract commits** on `main` (see Merge rules). M0 pre-wires every placeholder
into `App.tsx`, so streams replace their own component files and never need to touch `App.tsx`.

## Merge rules

1. **`main` is always green**: `pnpm check` and `pnpm test:e2e` pass. A stream rebases on `main` and re-runs both before it says "ready to merge".
2. **Contract change** (anything hub-only: model types, an interface, deps, `App.tsx`): the stream writes the change as **one
   isolated commit** prefixed `contract:` and stops to tell the user. The hub cherry-picks it to `main` (and logs a decision
   if it isn't trivial), then the other active streams rebase. Never let a contract change ride inside a big feature merge.
3. **New dependency** = a contract change. Most are installed in M0 already.
4. **Merge order inside a phase doesn't matter** thanks to ownership. Merge whatever is ready, one at a time, and run the checks after each.
5. **The hub does the bookkeeping at merge**: it folds `notes/streams/<ID>.md` into `notes/HISTORY.md` (one entry), gives the stream's
   proposed decisions D-numbers in `docs/DECISION-LOG.md` and adds them to `notes/DECISIONS.md`, updates `notes/NEXT.md` and the
   status board, and sets the stream file's status to `merged` (it stays as an archive).

## How to run a stream

**Locally (git worktrees):**

```bash
# from the main checkout (the hub)
git worktree add ../ideaw-a-chords -b ws/a-chords main
cd ../ideaw-a-chords && pnpm install && claude
# ... when merged:
git worktree remove ../ideaw-a-chords && git branch -d ws/a-chords
```

**Claude Code on the web / cloud:** one session per stream. The branch name may be assigned automatically;
write it into the stream file and the status board.

**Kickoff prompt for a stream session** (paste it as the first message):

> You are working on stream **\<ID\> \<name\>** of IDEAW. Read `docs/PLAN.md` (your stream section, Ownership,
> Merge rules), `docs/ARCHITECTURE.md` and `notes/streams/<ID>.md` (create it from the template in PLAN.md if it's missing).
> Write only inside your owned paths. For anything outside them, use the contracts, stubs and fakes as they are.
> If a contract must change, make an isolated `contract:` commit and stop to tell me.
> Done = the checklist is done, `pnpm check` and `pnpm test:e2e` are green after a rebase on main, and the stream file
> is updated (status, proposed decisions, handoff notes).
> When you finish, end your last message with one line, `READY TO MERGE` or `BLOCKED: <why>`, and send that same line to
> the hub with `send_message` (session_id `@parent`). Do not open a pull request; push your branch and stop.

**The hub does not wait to be told** (a clean finish sends the hub no notification; learned in Phase 1). Right after launching streams, the hub:
1. schedules its own check-ins with `send_later` (every ~5 min) and, on each one, reads every stream with `get_session` (`status_bucket`, `post_turn_summary`) and `git fetch` for new commits on `ws/*`;
2. when a stream is `completed`, reads its stream file and merges it into a scratch integration branch (a stream with a `contract:` commit goes first), then runs `pnpm check`, `pnpm test:e2e` and `pnpm build`, and looks at a screenshot of the combined app (checks that pass per stream can still fail combined);
3. stops scheduling check-ins once every stream is `completed` or `failed`, and reports once: what is green, what was fixed in integration, what still needs a person (listening checks, decisions, landing on `main`).
Every kickoff prompt carries the report-back line above (D-028); the hub launches streams with `create_session` (`source_revision: main`, `outcome_branch: ws/<…>`, tags `ideaw`, `phase-N`), so `@parent` reaches the hub. Do not rely on it: the check-ins above are the safety net.

**Stream file template**: `notes/streams/<ID>.md`

```markdown
# Stream <ID>: <name>
Branch: ws/<…> · Started: YYYY-MM-DD · Status: in progress | ready to merge | merged

## Checklist
(copied from PLAN.md; tick as you go)

## Log
- YYYY-MM-DD: what was done, what state it is in

## Proposed decisions (the hub numbers them at merge)
- <decision>. Why: … Rejected: …

## Contract change requests
- none

## Handoff / known issues
- …
```

---

## Phase 0: Foundation (serial, about 1 session)

**Goal:** a skeleton where every stream can work without waiting on another.

- [x] Scaffold Vite + React + TypeScript with pnpm. `tsconfig` strict + `noUncheckedIndexedAccess`; path alias `@/` → `src/`.
- [x] Install all planned runtime deps: `react react-dom zustand immer tone tonal idb-keyval @tonejs/midi nanoid`.
- [x] Tooling: Biome (lint + format), Vitest (Node env for pure modules, jsdom where needed), Playwright (Chromium, `webServer: pnpm dev`).
- [x] Scripts: `dev`, `build`, `preview`, `test`, `test:e2e`, `format`, and `check` (= `tsc --noEmit && biome check && vitest run`).
- [x] CI: `.github/workflows/ci.yml` runs `pnpm check`, `pnpm build` and the e2e smoke test on push. *(Green on GitHub for `main` at d62971b, 2026-12-08.)*
- [x] `src/model/`: `types.ts` (exactly ARCHITECTURE §4.1), `constants.ts`, `factories.ts` (default sketch per PRODUCT.md), `time.ts`, `ops.ts`, `migrations.ts`, all with tests.
- [x] `src/theory/`: public API types per §4.2; **naive stub** (free mode, triads, root position at octave 4) using `tonal`; real `scalePitchClasses` and `pitchName`.
- [x] `src/engine/`: `types.ts` per §4.3; `createFakeEngine()`; a `createToneEngine()` **stub** that plays block notes with one `PolySynth` (enough to hear something).
- [x] `src/store/`: the store per §4.4, with actions delegating to `model/ops`; history as a working minimal stack (stream D finishes coalescing and gestures).
- [x] `src/ui/common/`: `EngineProvider` + `useEngine()`, `theme.css` tokens (dark), a few primitives.
- [x] Placeholders, each exported from its owner's folder: `ui/shell/AppLayout`, `ui/shell/TransportBar` (working Play/Stop), `ui/tracks/TrackList`, `ui/chords/ChordLane` (plain textarea bound to `setChordText`), `ui/pianoroll/PianoRoll` (lists notes as text), `ui/sketchbook/SketchbookPanel`.
- [x] `src/app/`: `App.tsx` composes the placeholders; wiring: `store → engine.setSketch`; temporary `localStorage` save/restore of the current sketch; `?engine=fake` switch for e2e.
- [x] `tests/architecture.test.ts` (import rules) and `tests/e2e/smoke.spec.ts` (app loads, all regions render, Play toggles state).
- [x] `notes/streams/` set up; status board updated.

**Acceptance:** `pnpm dev` shows the layout, and Space plays a stub `C Am F G` loop. `pnpm check` and the e2e smoke test are green, and so is CI.
**Gate:** the user reviews `src/model/types.ts`, `src/engine/types.ts` and `src/theory/index.ts` before any Phase 1 stream starts.

---

## Phase 1: First sound (4 parallel streams)

### Stream A: Chords (theory + chord lane)

Owns `src/theory/**`, `src/ui/chords/**`, `docs/specs/chord-text.md`. Size: M (1–2 sessions; the picker is the last item).

- [x] Tokenizer and parser per spec §1–§3 and §5 (free/bar mode, holds, rests, `%`, comments, slash chords, alias table → `tonal`).
- [x] Errors with `src` ranges; never throws; an invalid slot becomes a rest.
- [x] `voiceProgression` per spec §6 rules 1–5 (`block` pattern only).
- [x] `renderChordTrack`: parse, voice, loop-fill or truncate, deterministic ids, memoized on `(text, voicing, beatsPerBar, lengthBars)` (not the key, D-019).
- [x] Table-driven tests: every example in spec §7 (1–13) plus the voicing fixtures, extended with 7th, slash and extended chords.
- [x] Key independence test (D-019): `renderChordTrack` returns identical notes for the same text in C major, A minor and F# major.
- [x] `ChordLane` UI: monospace text input with inline error underlines (overlay) and a tooltip message; chord blocks row aligned to `store.view`; "loop is N bars, progression is M: extend?" hint; Bake button (`bakeChordTrack`).
- [x] Voicing controls: octave −/+ and a bass on/off toggle.
- [x] **Chord picker** (manual entry, D-022; build it last so text entry ships first): a compact strip under the text input with the 12 roots, a short row of qualities (maj, m, 7, maj7, m7, dim, sus4, …), an optional bass note, and a row of the key's in-key chords as letters. Clicking appends the chord to the text and auditions it with `previewNote`. With a chord block selected, a click replaces that chord and <kbd>⌫</kbd> removes it.
- [x] The picker only edits text: a pure splice helper that uses the `src` ranges from `parseProgression`, respects free vs. bar mode, then calls `setChordText`. No contract change (a new export from `theory/index.ts` would be a `contract:` commit). Tests: append to empty text, append in free and bar mode, replace a middle chord, delete, invalid tokens next to the target, and a key change leaves the text untouched (D-019).
- [x] Propose a shortcut to show or hide the picker in the stream file; the hub adds it to PRODUCT.md.
- [x] Shortcut target (D-020): pressing <kbd>C</kbd> focuses the input. `ChordLane` already registers it with `registerFocusTarget('chords', …)` from `ui/common`; stream D's shortcut calls `focusTarget('chords')`.

**Done:** F2 works against the fake engine in e2e, by typing and by clicking the picker; all fixtures pass; a listening check of the default progression sounds smooth.

### Stream B: Engine (audio)

Owns `src/engine/**`. Size: M–L (2 sessions).

- [x] Pure `buildSchedule(sketch)`: note tracks plus `renderChordTrack` for chord tracks, mute/solo logic, notes clipped to the loop. Fully unit-tested.
- [x] `createToneEngine()` implementing every `AudioEngine` method except `renderOffline` (stub it; stream F may finish it).
- [x] Transport: `Tone.Transport.PPQ = 480`, BPM from the sketch, loop `[0, loopTicks)`, play from start, stop releases everything.
- [x] Live `setSketch` while playing (ARCHITECTURE §6): no stop, no stuck notes, edits heard within one bar.
- [x] Per-track `Tone.Channel` (volume/mute/solo), master limiter.
- [x] 5 instrument presets (`keys`, `pad`, `pluck`, `lead`, `bass`) as factories, tuned to sound pleasant by default.
- [x] Metronome (accent on beat 1), `previewNote`, `startNote`/`stopNote`, `getPositionTicks`, state events.
- [x] `?debug=engine` dev page or panel: buttons to play each preset and a test pattern.

**Done:** the listening checklist passes; `buildSchedule` tests are green; the fake and real engines are interchangeable.

### Stream C: Piano roll

Owns `src/ui/pianoroll/**`. Size: L (2 sessions).

- [x] Pure geometry module: tick↔x and pitch↔y conversion, snap, hit-testing (body vs. right-edge resize handle). Unit-tested.
- [x] SVG rendering (D-009): piano key gutter, rows (black keys shaded, in-key rows highlighted via `scalePitchClasses`), bar/beat/grid lines, notes, loop-end marker, dimmed notes past the loop.
- [x] Interactions: click empty = add a note (last used length, default = snap) and audition it; drag body = move (time + pitch, snapped); drag edge = resize; click = select; <kbd>Shift</kbd>-click = toggle; drag on empty = rubber-band select; double-click or <kbd>Del</kbd> = delete.
- [x] Keys: <kbd>↑</kbd><kbd>↓</kbd> (<kbd>⇧</kbd> for octave), <kbd>←</kbd><kbd>→</kbd> nudge, <kbd>Ctrl/⌘ D</kbd> duplicate after the selection, <kbd>Ctrl/⌘ A</kbd> select all.
- [x] Snap selector (1/4, 1/8, 1/16, 1/8T); horizontal zoom through `store.view`; vertical scroll (default centered by track: melody around C5, bass around C2).
- [x] `beginGesture`/`endGesture` around every drag (one undo step per gesture).
- [x] Playhead: rAF loop reading `engine.getPositionTicks()`, moving one element directly.
- [x] Local view state (`viewState.ts`): selection, snap, vertical scroll, last note length.

**Done:** F3 passes in e2e (add, move, resize, delete, undo), and editing 200 notes still feels instant.

### Stream D: Shell (layout, transport, tracks, undo)

Owns `src/ui/shell/**`, `src/ui/tracks/**`, `src/ui/common/**`, `src/store/history.ts`. Size: M (1–2 sessions).

- [x] Visual direction first: use the `frontend-design` skill to set theme tokens and the look of one track row and the transport, then build.
- [x] `AppLayout` per the PRODUCT.md screen layout (CSS grid; the chord lane is always visible; the piano roll fills the rest).
- [x] `TransportBar`: play/stop (first click calls `engine.unlock()`), BPM (number input + drag), meter 3/4 or 4/4, loop length (1/2/4/8/16/32), key (tonic + mode), metronome toggle, sketch name (inline rename).
- [x] `TrackList`: select, rename, instrument select, volume slider, M/S, add track (note or chord, respecting limits), remove (undoable).
- [x] Shortcut registry (`shortcuts.ts`): one keydown listener, ignored inside text inputs (except <kbd>Esc</kbd>), with the PRODUCT.md table wired up for the actions that exist (other streams register theirs).
- [x] `store/history.ts`: gesture grouping, `setChordText` coalescing (1 s, same track), cap 100, `canUndo`/`canRedo`. Fully unit-tested.
- [x] Shared primitives in `ui/common`: Button, Toggle, Slider, Select, NumberDrag, icons.

**Done:** F1 passes in e2e; every transport and track control changes the sound (fake-engine assertions plus a listening check); undo/redo tests are green.

### M1 integration (hub, about half a session)

- [x] Merge A, B, C and D (rebase, check, e2e after each).
- [ ] Replace the M0 stubs that are left; delete dead placeholder code. *(Only the Sketchbook placeholder and the `localStorage` save remain; stream E replaces both.)*
- [x] e2e: F1, F2 and F3 end-to-end against the fake engine.
- [ ] Run the **listening checklist** (below) with the real engine.
- [x] Log decisions and update HISTORY, NEXT and the status board.

---

## Phase 2: Keep it and faster ideas (5 independent streams)

### Stream E: Sketchbook (M2)

Owns `src/persistence/**`, `src/ui/sketchbook/**`. Size: M.

- [x] `sketchbook` API per ARCHITECTURE §4.5 on `idb-keyval`; `migrate()` on load; remembers the last-opened sketch.
- [x] `startAutosave` (debounce 500 ms, flush on `visibilitychange`/`pagehide`); a one-time import of the M0 `localStorage` sketch.
- [x] Sketchbook panel: list (name, key, BPM, "edited 3 min ago"), open, new (<kbd>Alt N</kbd>), duplicate as a variation, rename, delete with undo-toast.
- [x] JSON export of one sketch or all, and JSON import (validate + migrate).
- [x] Tests: persistence against `fake-indexeddb`; e2e for F4 (edit, reload, same state).

### Stream F: Export (M2)

Owns `src/io/**`, `src/engine/offline.ts`, `src/ui/shell/ExportMenu.tsx`. Size: S–M.

- [x] MIDI: one track per sketch track (chord tracks baked with `renderChordTrack`), tempo and meter meta events, track names, General MIDI program hints. File name `<sketch name>.mid`.
- [x] WAV: `engine.renderOffline(sketch, loops)` (implemented in `engine/offline.ts`, reusing the instrument factories) → 16-bit/44.1 kHz WAV encoder → download. Loop count option (1, 2, 4).
- [x] Copy the chord text to the clipboard (one click).
- [x] Export menu (<kbd>Ctrl/⌘ E</kbd>).
- [x] Tests: MIDI round trip (write with `@tonejs/midi`, read back, compare notes/ticks/tempo); WAV header and length tests. Manual: F5 in a real DAW (still owed by the user).

### Stream G: Live input (M3)

Owns `src/input/**`, `src/ui/shell/RecordButton.tsx`. Size: M.

- [x] Computer keyboard as an instrument (two rows, `A`…`K` = white keys, `W E T Y U` = black keys, `Z`/`X` = octave down/up) playing the selected track via `startNote`/`stopNote`. Active only when "keys mode" is toggled, so it doesn't fight shortcuts.
- [x] Web MIDI input (where supported): device picker, note on/off, velocity.
- [x] Recording: arm with <kbd>R</kbd>, a one-bar count-in, record while looping, quantize to the piano roll snap on commit (one undo step per take), with an overdub merge.
- [x] Tests: pure recorder (events → quantized notes); e2e with simulated key events.

### Stream H: Harmony helpers (M3)

Owns `src/theory/**`, `src/ui/chords/**`. Size: M.

- [x] Chord rhythm patterns `arp-up` and `pulse-8` (spec §6.6) plus a pattern selector in the chord lane.
- [x] Auto-bass: `generateBass(progression, style)` with styles root-whole, root-8ths and root-fifth; a "Fill bass from chords" action targeting a note track (one undo step).
- [x] Chord suggestions (small): typing `?` as a slot shows 3 common next chords in the key.
- [x] Tests: fixtures for each feature.

### Stream I: Melody helpers (M3)

Owns `src/ui/pianoroll/**`. Size: M.

- [x] Chord-tone ghosts: under each chord's time span, rows that are chord tones get tinted (from `parseProgression` events).
- [x] Scale snap toggle: new or moved notes snap to the nearest in-key pitch.
- [x] Melody tools on a selection: transpose by a scale step, reverse, invert around the first note, double/halve the durations, "repeat to fill the loop".
- [x] Note length presets and "draw mode" (click-drag paints notes at the snap length).
- [x] Tests: pure tool functions; e2e for scale snap.

---

## Phase 3: Quick wins (M4; three independent streams, D-047)

Chosen from the backlog by the user on 2026-12-08: the four cheapest items that make sketching faster, plus the known leftovers
from `notes/NEXT.md`. **No contract change is planned** (no model, store, engine-interface or dependency change). The leftovers are
folded into the stream that owns the folder, so no stream writes outside its own paths. Each stream may add one e2e spec,
`tests/e2e/<id>-*.spec.ts`, and may edit an older spec only where its own change breaks it.

**Hub wiring at integration** (the streams expose, the hub wires `src/app/**`; each stream lists what it exposes in its handoff):
- `createInput({ getGrid })` ← the roll's snap grid (K exports it from `ui/pianoroll/index.ts`), and `createInput({ getMetronome })` ← J's metronome state.
- Update `docs/PRODUCT.md` (shortcut table, "Out of v1" list, default layout) and the specs when a stream merges.

**Cross-stream rule (J ↔ K):** a handler that has handled a key calls `e.preventDefault()`, and the global shortcut registry (J) ignores
events with `defaultPrevented`. That ends the double handling of <kbd>Del</kbd> and <kbd>Ctrl/⌘ D</kbd> without either stream touching the other's files.

### Stream J: Quick capture (M4)

Owns `src/ui/shell/**`, `src/ui/sketchbook/**`, `src/ui/common/**`, `src/ui/tracks/**`, `src/input/**`. Size: M.

- [ ] **Tap tempo:** a `Tap` button next to the BPM and the <kbd>T</kbd> shortcut. A pure `tapTempo(timestamps)`: the mean of the last four intervals, reset after a 2 s gap, needs 2 taps, clamped to 40–240. One tap session = one undo step (`beginGesture`/`endGesture`).
- [ ] **Quick switcher:** <kbd>Ctrl/⌘ K</kbd> opens a small overlay inside the sketchbook feature: sketches newest first, type to filter by name, <kbd>↑</kbd><kbd>↓</kbd> + <kbd>Enter</kbd> opens (through the sketchbook service, which clears undo, D-046), <kbd>Esc</kbd> closes and restores focus. Opens without a perceptible delay.
- [ ] **Metronome state** moves out of `TransportBar` React state into `ui/common` (a tiny external store with `useMetronome`, `getMetronome`, `setMetronome`), remembered in `localStorage`. In `input/`, replace the `metronomeAfterCountIn` boolean with `getMetronome?: () => boolean`, so the count-in restores whatever Click was. Expose both; the hub wires `main.tsx`.
- [ ] **Registry:** the global shortcut registry skips events with `defaultPrevented` (the J↔K rule above).
- [ ] **New sketches get distinct names:** when `New` would create a name that is already in the sketchbook, add a suffix (`Sketch 12-08 21:14 (2)`).
- [ ] Export menu: the "WAV file" label no longer wraps.
- [ ] Tests: `tapTempo` table test; switcher filter/order unit test; input test for `getMetronome`; e2e `j-quick.spec.ts` (tap four times → BPM changes in one undo step; <kbd>Ctrl K</kbd> switches sketch by keyboard; Click state survives a count-in).

### Stream K: Velocity (M4)

Owns `src/ui/pianoroll/**`. Size: S–M.

- [ ] **Velocity lane:** a strip under the notes (one bar per note, height = velocity 1–127, the track's colour, selected notes highlighted). Drag a bar to set its velocity; if the bar is in the selection, every selected note moves by the same amount (clamped), like D-039. One drag = one undo step (D-025). Toggle: a toolbar button and <kbd>Alt</kbd>+<kbd>V</kbd>. **Default off** (principle 1: velocity is polish); the state is remembered in `localStorage`.
- [ ] Pure geometry for the lane (value ↔ pixel, bar hit-test, shift-by-delta with clamping), unit tested.
- [ ] **Leftovers:** chord-tone ghosts follow the chord track's mute (hidden while it is muted) and no longer tint every octave without reason (decide the range, record it as a proposed decision); Del and <kbd>Ctrl/⌘ D</kbd> in the roll call `preventDefault` (the J↔K rule); the roll's stale hint tooltip is updated.
- [ ] Export `getRollGrid(): Tick` (the current snap in ticks) from `ui/pianoroll/index.ts`. The hub wires it into `createInput({ getGrid })`, so recording quantizes to the roll's snap.
- [ ] Tests: geometry; e2e `k-velocity.spec.ts` (toggle lane, drag changes `velocity` in the store, undo restores it in one step).

### Stream L: Ideas (M4)

Owns `src/theory/**`, `src/ui/chords/**`, `docs/specs/chord-text.md`. Size: M.

- [ ] **Random idea generator:** pure `generateIdea({ key, lengthBars, beatsPerBar, seed })` in `theory` (seeded RNG, so tests are exact) returning chord text and a motif (`Omit<Note,'id'>[]`). Progressions come from common diatonic patterns in the key (write the table into the spec, with a test row each); the motif is one or two bars of a small rhythm-cell table, chord tones on strong beats, mostly stepwise, around octave 5, ending on a chord tone, repeated to fill the loop. Add the rules to `docs/specs/chord-text.md` (or a new spec section) before the code.
- [ ] **UI:** an `Idea` (dice) button in the chord lane plus a free shortcut (propose one; it must not collide with the table in PRODUCT.md or with keys mode). One press replaces the chord text and the target melody track's notes in **one undo step**, then keeps playing. Target track: the selected note track, else the first non-bass note track. Optional if cheap: <kbd>Shift</kbd>+click rerolls only the motif.
- [ ] **Chord picker closed by default**, <kbd>Shift</kbd>+<kbd>C</kbd> toggles it (D-048). A saved `ideaw.chordPicker` value still wins.
- [ ] **Native undo in the chord textarea:** `Ctrl/⌘ Z` and `Shift Ctrl/⌘ Z` inside the textarea call the store's undo and redo (intercept `beforeinput` with `historyUndo`/`historyRedo`), so the textarea and the store history can't diverge.
- [ ] Tests: every generated progression parses with no errors and uses only in-key chords; every motif note is in the key, within the loop, in range, with no overlaps; chord tones on downbeats (check against `parseProgression`); same seed gives the same idea; major and minor, 3/4 and 4/4, 1–32 bars. e2e `l-ideas.spec.ts` (picker starts closed, <kbd>Shift C</kbd> opens it; the Idea button changes text and notes, and one undo restores both).

**Merge gate (hub):** merge J, K, L on a scratch integration branch, wire `main.tsx`, update PRODUCT.md, run `pnpm check`, `pnpm test:e2e`, `pnpm build`, and look at a screenshot.
**Listening checks owed** (the cloud has no audio): count-in with Click on and off, a few rolled ideas (do they sound musical?), velocity changes audible on the loop, plus the checks still open from Phase 2.

## Backlog (unordered; promote to a stream when wanted)

Drum track (a step grid; needs a contract change: a new `kind: 'drums'`) · sampled piano preset · swing and humanize (needs a model field, so a contract change) ·
A/B variations inside one sketch · share via URL (compressed sketch in the hash) · PWA install and offline (a new dependency, so a contract change) ·
touch-friendly layout (out of v1 scope today) · two tabs on one sketch (last write wins; a `BroadcastChannel` warning) ·
reroll the motif only, or the chords only, in the idea generator.

## Listening checklist (run at every milestone with the real engine)

- [ ] No click or gap at the loop seam, at 60 and at 180 BPM.
- [ ] Stop releases everything (no stuck notes), including stopping mid-chord and while dragging a note.
- [ ] Editing chord text while playing changes the sound within one bar, with no dropout.
- [ ] Changing BPM while playing stays in time.
- [ ] Mute and solo combinations behave as expected; volume changes are smooth (no zipper noise).
- [ ] Note preview on click in the piano roll is immediate (it feels under 30 ms).
- [ ] The master doesn't clip with all six tracks at full volume.
- [ ] The default sketch sounds pleasant enough to want to keep going.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Rebuilding parts while playing glitches | Rebuild at the current position and release orphans; fall back to swapping at the next bar. Listening checklist. |
| Autoplay policy blocks audio | `unlock()` on the first Play click; show a "click to enable audio" state while `locked`. |
| Scope creep toward a "real DAW" | Principle 3 plus the out-of-scope list; new ideas go to the Backlog, not into code. |
| Contract churn breaks parallel streams | M0 review gate; isolated `contract:` commits; the hub rebases active streams right away. |
| Gaps in `tonal`'s symbol coverage | Our own alias table plus spec fixtures; unknown symbols degrade to rests with errors. |
| Merge conflicts in shared notes | Streams write only `notes/streams/<ID>.md`; only the hub edits the shared notes. |
