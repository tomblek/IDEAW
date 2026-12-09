# IDEAW — Architecture

How the app is built. The **contracts** in §4 are the agreements that let the workstreams run in parallel.
Changing one is a *contract change* (see [PLAN.md § Merge rules](PLAN.md#merge-rules)).
The reasons behind these choices are numbered in [`DECISION-LOG.md`](DECISION-LOG.md).

## 1. Shape of the system

A static single-page app with no server. Everything runs in the browser, and data lives in IndexedDB (D-002).

```
 keyboard/mouse/MIDI ─▶ ui/* , input/ ──actions──▶ store ─────────subscribe─────────▶ engine (Tone.js) ─▶ 🔊
                          ▲                      (Sketch doc,                           │
                          │                       history,                             │ getPositionTicks()
                          └─────── selectors ─────  view)                               ▼
                                                    │          ui playhead ◀── rAF poll ┘
                                                    └─ debounced subscribe ─▶ persistence (IndexedDB)

 theory/ (pure): chord text ─parse─▶ ChordEvents ─voice─▶ Notes   ← used by engine, ui/chords, ui/pianoroll, io, store
 io/:            Sketch ─▶ MIDI file · engine.renderOffline ─▶ WAV
```

- **One source of truth:** the `Sketch` document in the store. Everything else is derived from it: the engine
  schedule, chord notes, the persisted copy and exports.
- **UI never talks to Tone.js.** UI code calls store actions, plus a small engine surface (`previewNote`, play/stop,
  position) through `useEngine()`.
- **The playhead position never goes into the store.** The UI polls `engine.getPositionTicks()` in a
  `requestAnimationFrame` loop and moves a DOM element directly, so React doesn't re-render 60 times a second.

## 2. Stack

| Concern | Choice | Decision |
|---|---|---|
| Language / UI | TypeScript (strict, `noUncheckedIndexedAccess`) + React + Vite, pnpm | D-003 |
| Audio | Tone.js, only inside `src/engine/` | D-004 |
| Music theory | `tonal` (chord symbols, scales, notes), only inside `src/theory/` | D-005 |
| State | zustand (+ immer) with one store; undo = snapshot stack | D-007 |
| Persistence | IndexedDB via `idb-keyval` | D-002 |
| MIDI export | `@tonejs/midi` | – |
| IDs | `nanoid` | – |
| Styling | CSS Modules + CSS custom-property theme tokens (`ui/common/theme.css`) | D-016 |
| Tests | Vitest (unit, next to the source), Playwright (e2e, Chromium), Biome (lint + format) | D-014 |
| CI | GitHub Actions: `pnpm check` + `pnpm build` + e2e smoke | D-014 |

All runtime dependencies are installed in M0, so parallel worktrees don't fight over the lockfile.

## 3. Modules and import rules

```
src/
  app/          composition root: main.tsx, App.tsx, engine↔store↔persistence wiring
  model/        CONTRACT: types, constants, factories, time helpers, pure immutable ops, migrations
  theory/       chord text parser, voicing, scales, generators (pure TS)
  engine/       AudioEngine interface + Tone implementation, instruments, schedule builder, fake engine
  store/        zustand store: sketch doc, selection, shared timeline view, actions, history
  persistence/  sketchbook in IndexedDB, autosave, JSON import/export
  io/           MIDI export, WAV encode, file download helpers
  input/        computer-keyboard and Web MIDI note input, recording
  ui/
    common/     shared primitives (Button, Knob/Slider, Select, icons), theme, engine context/useEngine
    shell/      AppLayout, TransportBar, shortcut registry
    tracks/     TrackList / TrackHeader
    chords/     ChordLane (text input + chord blocks)
    pianoroll/  PianoRoll editor
    sketchbook/ sketch list / open / new / rename
tests/
  e2e/                  Playwright flows F1–F6 (docs/PRODUCT.md)
  architecture.test.ts  checks the import rules below
```

**Allowed imports** (checked by `tests/architecture.test.ts`; anything not listed is forbidden):

| Module | May import |
|---|---|
| `model` | nothing internal (only `nanoid`) |
| `theory` | `model`, `tonal` |
| `engine` | `model`, `theory`, `tone` |
| `store` | `model`, `theory` |
| `persistence` | `model`, `idb-keyval` |
| `io` | `model`, `theory`, `engine` (public index), `@tonejs/midi` |
| `input` | `model`, `store`, `engine` (public index) |
| `ui/*` | `model`, `store`, `theory`, `engine` (public index, via `ui/common` hooks), `ui/common`, `react` |
| `ui/shell` (extra) | `io`, for the Export menu |
| `app` | everything |

Further rules:
- **Public entry points:** other modules import a module only through its `index.ts`. Internals stay private.
- **UI features don't import each other.** They share through `store` or `ui/common`. `app/App.tsx` composes them.
- **`tone` only in `engine/`, `tonal` only in `theory/`.** Everything else uses our own types.
- `model` and `theory` are framework-free and side-effect-free, so they run in Node tests.

## 4. Contracts (written in M0; changing one is a contract change)

### 4.1 Model: `src/model/types.ts`

```ts
export type Id = string;          // nanoid(10)
export type Tick = number;        // integer ticks; PPQ ticks per quarter note
export type Midi = number;        // 0–127, 60 = C4
export type PitchClass = number;  // 0–11, 0 = C

export type ScaleMode = 'major' | 'minor';
export interface Key { tonic: PitchClass; mode: ScaleMode }

export type InstrumentId = 'keys' | 'pad' | 'pluck' | 'lead' | 'bass';

export interface Note {
  id: Id;
  pitch: Midi;
  start: Tick;      // from sketch start
  duration: Tick;   // > 0
  velocity: number; // 1–127, default 100
}

interface TrackBase {
  id: Id;
  name: string;
  instrument: InstrumentId;
  volume: number;   // 0–1 linear, default 0.8
  muted: boolean;
  solo: boolean;
}
export interface NoteTrack extends TrackBase { kind: 'notes'; notes: Note[] }
export interface ChordTrack extends TrackBase {
  kind: 'chords';
  text: string;     // SOURCE OF TRUTH, e.g. "| C | Am | F | G |" (D-006)
  voicing: Voicing;
}
export type Track = NoteTrack | ChordTrack;

export interface Voicing {
  octave: number;                         // center octave, default 4
  bass: boolean;                          // add bass note, default true
  pattern: 'block' | 'arp-up' | 'pulse-8'; // v1 implements 'block'; others in stream H
}

export interface Sketch {
  schemaVersion: 1;
  id: Id;
  name: string;
  createdAt: number;   // epoch ms
  updatedAt: number;   // epoch ms; set by the store on every change
  bpm: number;         // 40–240
  beatsPerBar: 3 | 4;  // beat = quarter note
  lengthBars: number;  // loop length, 1–32
  key: Key;
  tracks: Track[];     // 1–6 (D-021), at most 1 ChordTrack (D-017)
}
```

`src/model/constants.ts`: `PPQ = 480`, `LIMITS = { maxTracks: 6, maxChordTracks: 1, minBars: 1, maxBars: 32, minBpm: 40, maxBpm: 240, minPitch: 21, maxPitch: 108 }`.
`src/model/factories.ts`: `createDefaultSketch()`, `createNoteTrack(partial?)`, `createChordTrack(partial?)`.
`src/model/time.ts`: `ticksPerBar(sketch)`, `loopTicks(sketch)`, `snapTick(t, grid)`, `GRID = { q: 480, e: 240, s: 120, et: 160 }`.
`src/model/ops.ts`: pure functions `(sketch, args) → sketch` for every store action (the store wraps them).
`src/model/migrations.ts`: `migrate(unknown) → Sketch`. Bump `schemaVersion` and add a step whenever stored data changes shape.

### 4.2 Theory: `src/theory/index.ts`

```ts
export interface ChordEvent {
  symbol: string; root: PitchClass; bass: PitchClass | null; pitchClasses: PitchClass[];
  start: Tick; duration: Tick; src: [number, number];
}
export interface ParseError { message: string; src: [number, number] }
export interface Progression { events: ChordEvent[]; bars: number; errors: ParseError[] }

export function parseProgression(text: string, ctx: { beatsPerBar: 3 | 4 }): Progression;  // chords are letters; the key never affects them (D-019)
export function voiceProgression(events: ChordEvent[], voicing: Voicing): Omit<Note, 'id'>[];
/** parse + voice + loop-fill to sketch length. Memoized; note ids are deterministic (`${track.id}:${i}`). */
export function renderChordTrack(track: ChordTrack, sketch: Sketch): Note[];
export function scalePitchClasses(key: Key): PitchClass[];
export function pitchClassName(pc: PitchClass): string; // 1 → "C#"
export function pitchName(pitch: Midi): string;   // 61 → "C#4"
// Phase 3 (D-050): chords from a melody, and writing whole bars into chord text.
export function harmonizeMelody(req: HarmonizeRequest): string[]; // one entry per bar: "Am" or "F G"; seeded
export function spliceBars(text: string, fromBar: number, content: string[], loopBars: number): string;
```

Behavior is specified in [`specs/chord-text.md`](specs/chord-text.md). M0 ships a naive stub
(free mode, triads, root position) so the engine and UI streams can make sound before stream A lands.

### 4.3 Engine: `src/engine/types.ts`

```ts
export type EngineState = 'locked' | 'stopped' | 'playing'; // locked = AudioContext not yet started

export interface AudioEngine {
  unlock(): Promise<void>;                 // must be called from a user gesture (first Play click)
  setSketch(sketch: Sketch): void;         // rebuild the full schedule; cheap; OK while playing (D-010)
  play(): void;                            // always loops, from bar 1
  stop(): void;                            // releases all voices, returns to start
  getState(): EngineState;
  onStateChange(cb: (s: EngineState) => void): () => void;
  getPositionTicks(): Tick;                // position inside the loop; poll from rAF
  setMetronome(on: boolean): void;
  previewNote(trackId: Id, pitch: Midi, duration?: Tick): void; // audition through the track's instrument
  startNote(trackId: Id, pitch: Midi, velocity: number): void;  // live input (stream G)
  stopNote(trackId: Id, pitch: Midi): void;
  renderOffline(sketch: Sketch, loops: number): Promise<AudioBuffer>; // WAV export (stream F)
  dispose(): void;
}
export interface ScheduledNote { trackId: Id; pitch: Midi; start: Tick; duration: Tick; velocity: number }
export function buildSchedule(sketch: Sketch): ScheduledNote[]; // pure; M0 has a basic version, stream B extends it
export function createToneEngine(): AudioEngine;  // real, stream B
export function createFakeEngine(): AudioEngine & { calls: Array<[string, unknown[]]> }; // tests, M0
```

Inside the engine, `buildSchedule(sketch) → ScheduledNote[]` is a **pure** function (chord tracks are
rendered with `renderChordTrack`, mute/solo applied) and is unit-tested. The Tone layer only plays what it returns.

### 4.4 Store: `src/store/index.ts`

```ts
interface AppState {
  sketch: Sketch;
  selectedTrackId: Id | null;
  view: { pxPerBeat: number; scrollTick: Tick };  // shared by chord lane + piano roll so bars line up
  canUndo: boolean; canRedo: boolean;
  actions: {
    loadSketch(s: Sketch): void;                  // replace the doc, clear history
    setSketchProps(p: Partial<Pick<Sketch, 'name' | 'bpm' | 'beatsPerBar' | 'lengthBars' | 'key'>>): void;
    addTrack(kind: Track['kind']): Id | null;      // null when at a limit
    updateTrack(id: Id, patch: Partial<Omit<NoteTrack, 'id' | 'kind' | 'notes'>> & { voicing?: Voicing }): void;
    removeTrack(id: Id): void;
    selectTrack(id: Id): void;
    addNotes(trackId: Id, notes: Omit<Note, 'id'>[]): Id[];
    updateNotes(trackId: Id, changes: Array<Pick<Note, 'id'> & Partial<Omit<Note, 'id'>>>): void;
    deleteNotes(trackId: Id, ids: Id[]): void;
    setChordText(trackId: Id, text: string): void; // consecutive edits within 1 s coalesce into one undo step
    bakeChordTrack(trackId: Id): Id | null;        // new note track holding the rendered chord notes
    undo(): void; redo(): void;
    beginGesture(): void; endGesture(): void;      // a drag = one undo step
    setView(p: Partial<AppState['view']>): void;
  };
}
export const useApp: UseBoundStore<StoreApi<AppState>>; // with subscribeWithSelector
export function createAppStore(initial?: Sketch): typeof useApp; // a fresh store, for tests
```

UI-local state (piano roll selection, snap, vertical scroll, hover) lives in the feature's own small store,
for example `ui/pianoroll/viewState.ts`, not in the app store.

### 4.5 Persistence: `src/persistence/index.ts` (stream E)

```ts
export interface SketchMeta { id: Id; name: string; updatedAt: number; bpm: number; key: Key }
export const sketchbook: {
  list(): Promise<SketchMeta[]>;            // newest first
  load(id: Id): Promise<Sketch | null>;     // runs migrate()
  save(sketch: Sketch): Promise<void>;
  remove(id: Id): Promise<void>;
  lastOpenedId(): Promise<Id | null>;
};
export function startAutosave(store: typeof useApp): () => void; // debounce 500 ms; flush on visibilitychange
```

Until stream E lands, M0's `app/` keeps the current sketch in `localStorage` so test ideas survive a reload.

## 5. Time model

- Integer **ticks** with **PPQ = 480** (D-008). 480 = 2⁵·3·5, so it divides evenly into triplets and 1/64 notes,
  and it is `@tonejs/midi`'s default resolution, so MIDI export needs no conversion.
- The beat is always a quarter note. `ticksPerBar = PPQ × beatsPerBar`. The loop is `[0, lengthBars × ticksPerBar)`.
- Notes that start at or after the loop end are kept but dimmed and not played. Notes that cross the loop end are cut at the end.
- Tempo is global and constant per sketch. Ticks never depend on BPM, so changing tempo never moves notes.

## 6. Audio engine notes (stream B)

- One `Tone.Channel` per track (volume, mute, solo), then a master `Tone.Limiter`, then the output.
- Instruments are factories in `engine/instruments/` and use synths only in v1 (D-011): `keys` (FM/EP-ish poly),
  `pad` (slow-attack detuned saw poly + filter), `pluck` (short triangle/pluck poly), `lead` (mono square + glide),
  `bass` (mono saw + filter envelope).
- `setSketch` while playing rebuilds each track's `Tone.Part` at the current transport position and
  releases voices that are now orphaned. No stop, no glitch. If that ever proves glitchy, fall back to swapping at the next bar line.
- The metronome is a separate short click synth with an accent on beat 1, not routed through track channels.
- `lookAhead` is kept small (`latencyHint: 'interactive'`); `previewNote` and `startNote` play immediately.

## 7. Undo model

- History is a stack of `Sketch` snapshots, capped at 100 (D-007). Sketches are a few KB, so snapshots are cheap and obviously correct.
- Every doc-changing action pushes one snapshot, except: inside `beginGesture()`…`endGesture()` only the first
  change pushes, and `setChordText` on the same track within 1 s coalesces.
- `loadSketch` clears history. View and selection changes are never in history.

## 8. Testing strategy

| Layer | How | Bar |
|---|---|---|
| `model`, `theory`, `engine/buildSchedule`, piano-roll geometry, `io` MIDI | Vitest, table-driven, Node env | Every spec example is a test. Pure code aims for close to 100% coverage. |
| Store actions + history | Vitest | Every action, plus undo/redo round trips |
| UI components | Playwright e2e against `pnpm dev`, with the engine swapped for `createFakeEngine()` via `?engine=fake` | Flows F1–F6 |
| Sound | Manual **listening checklist** (PLAN.md) at each milestone | No clicks at the loop seam, no stuck notes, changes land in time |
| Architecture | `tests/architecture.test.ts` | Import rules in §3 |

## 9. Conventions

- Named exports only. One React component per file, named `PascalCase.tsx`. Hooks are `useX.ts`; pure helpers are `camelCase.ts`.
- Unit tests sit next to their file as `x.test.ts`.
- No `any`; `unknown` plus narrowing at the edges (file import, IndexedDB, MIDI input).
- Musical constants have names: `PPQ`, `GRID.e`, never a bare `240`.
- Comments explain *why*. When code follows a decision, cite it, e.g. `// D-010: full rebuild, no diffing`.
