# Decision log (permanent)

Every decision that shapes later work: a choice between real alternatives. The log is append-only and numbered.
Never delete or rewrite an entry; to reverse one, add a new entry and set the old one's status to `superseded by D-0xx`.
`notes/DECISIONS.md` holds a one-line copy of the latest 10, so they load every session.
Cite decisions in code comments as `D-0xx`.

Entry format:

```
## D-0xx · YYYY-MM-DD · Title
Status: active | superseded by D-0yy
Decision: …
Why: …
Rejected: …
```

---

## D-001 · 2026-12-08 · A sketchpad, not a DAW
Status: active
Decision: IDEAW does only the first minutes of an idea: one loop, at most 4 MIDI tracks, built-in synths, text chords,
a simple piano roll. No audio recording, plugins, mixer, automation or multi-section arrangement in v1.
Why: the goal is to catch ideas before they fade. Real DAWs already do production, so finished ideas go there through export.
Rejected: a general-purpose browser DAW (huge scope, competes with tools that already exist).

## D-002 · 2026-12-08 · Local-first static web app, no backend
Status: active
Decision: a static SPA. Data lives in IndexedDB, with JSON/MIDI/WAV export for backup and moving ideas out. No accounts.
Why: personal use. Zero hosting and ops, works offline, instant load.
Rejected: a backend with sync (overkill now; file export/import covers backup); localStorage only (size limits, sync writes).

## D-003 · 2026-12-08 · TypeScript + React + Vite, pnpm
Status: active
Decision: TypeScript in strict mode with React on Vite; pnpm as the package manager.
Why: the best-known stack for both of us, with a large ecosystem, fast dev server and good test tools. pnpm shares its
package store across worktrees, which saves disk and install time.
Rejected: Svelte/Solid (fine, but fewer ready answers); vanilla TS (slower UI work); npm (duplicate installs per worktree).

## D-004 · 2026-12-08 · Tone.js for audio, behind an `AudioEngine` interface
Status: active
Decision: Tone.js handles transport, scheduling and synths. Only `src/engine/` imports it; everything else uses the
`AudioEngine` interface, and a fake engine is used in tests.
Why: Tone.js already solves sample-accurate scheduling, looping and synth voices. The interface keeps it swappable and lets UI tests run without audio.
Rejected: raw Web Audio (rebuilding the scheduler and synths ourselves); a WASM engine (overkill).

## D-005 · 2026-12-08 · `tonal` for music theory, our own progression grammar
Status: active
Decision: `tonal` resolves chord symbols, scales and note names. We write the progression grammar (bars, holds, repeats, numerals) ourselves, per `docs/specs/chord-text.md`.
Why: chord-quality tables are tedious and easy to get wrong. The progression syntax is the product's personality, so we own it.
Rejected: hand-written chord tables; a parser generator (overkill for a tiny grammar).

## D-006 · 2026-12-08 · Chord track: the text is the source of truth
Status: active
Decision: a chord track stores its progression as text. Notes are derived from it deterministically (parse, then voice).
"Bake" copies them into a normal note track for hand edits.
Why: keeps chords editable as text (principle 4), and undo and storage stay trivial.
Rejected: storing chords as notes (loses the text, can't re-voice); two-way sync between text and notes (complex, ambiguous).

## D-007 · 2026-12-08 · zustand store with snapshot undo
Status: active
Decision: one zustand store holds the immutable `Sketch` document. Undo is a stack of whole-sketch snapshots (capped at 100),
with drag gestures grouped and chord-text edits coalesced.
Why: sketches are a few KB, so snapshots are cheap and obviously correct. zustand works outside React (engine wiring) with little boilerplate.
Rejected: Redux (boilerplate); command-pattern undo (more code to get right); CRDTs (no collaboration needed).

## D-008 · 2026-12-08 · Integer ticks at PPQ 480
Status: active
Decision: all musical time is integer ticks, 480 per quarter note. The beat is always a quarter note. Meters are 4/4 and 3/4 in v1.
Why: no float drift, and tempo changes never move notes. 480 divides into triplets and 1/64 notes and is `@tonejs/midi`'s default resolution.
Rejected: seconds or beats as floats (rounding bugs); PPQ 96/192 (coarser; doesn't match the MIDI export default); 6/8 in v1 (needs a compound-meter model).

## D-009 · 2026-12-08 · SVG piano roll with an rAF playhead
Status: active
Decision: the piano roll renders with SVG/DOM. The playhead is one element moved by a `requestAnimationFrame` loop reading the engine position, outside React state.
Why: easy hit-testing and Playwright-testable DOM, and fast enough at sketch scale (hundreds of notes). This keeps React out of the 60 fps path.
Rejected: canvas (manual hit-testing, harder to test). Revisit if sketches pass about 1000 notes.

## D-010 · 2026-12-08 · The engine rebuilds the whole schedule on every change
Status: active
Decision: `engine.setSketch()` rebuilds every track's schedule from scratch, even while playing. There is no diffing.
Why: sketches are tiny, so a rebuild is microseconds. Diffing adds bugs (stuck or duplicated notes) for no gain.
Rejected: incremental patching of Tone parts.

## D-011 · 2026-12-08 · Synth presets only in v1
Status: active
Decision: instruments are 5 built-in Tone.js synth presets (keys, pad, pluck, lead, bass). No downloaded samples.
Why: zero load time (principle 2), no asset hosting, and they can be tuned in code.
Rejected: sampled piano (many MB, load latency); it's on the backlog as an optional preset.

## D-012 · 2026-12-08 · Target the latest desktop Chrome
Status: active
Decision: build and test for current desktop Chromium. Other browsers are best effort.
Why: single user; Chromium has the best Web Audio and Web MIDI support and matches the Playwright test browser.
Rejected: Safari/Firefox/mobile parity in v1 (AudioContext and Web MIDI quirks for no personal benefit).

## D-013 · 2026-12-08 · Contract-first, parallel worktrees, hub and spokes
Status: active
Decision: a serial M0 lands the contracts (model types, engine/theory/store APIs) with stubs. Then streams run in parallel git
worktrees, each owning its folders. A hub session on `main` merges, owns the hub-only files and keeps the shared notes.
Contract changes are isolated `contract:` commits cherry-picked to `main` first.
Why: lets 3–4 Claude sessions build at once without merge conflicts or blocking on each other.
Rejected: building sequentially (slow); parallel work without contracts (merge conflicts, incompatible assumptions).

## D-014 · 2026-12-08 · Tooling: Vitest, Playwright, Biome, GitHub Actions
Status: active
Decision: Vitest unit tests sit next to the source; Playwright e2e runs on Chromium with a fake engine; Biome handles lint and format;
CI runs `pnpm check`, the build and the e2e smoke test.
Why: native to Vite, fast, and one tool for lint and format. The fake engine makes UI tests deterministic.
Rejected: Jest (ESM friction under Vite); ESLint + Prettier (two tools and more config).

## D-015 · 2026-12-08 · Working-style defaults
Status: active
Decision: Claude asks before big changes (contracts, new deps, scope, deleting work); otherwise it acts and reports.
Explanations stay brief, with the why for non-obvious choices.
Why: defaults chosen at kickoff without an interview. The user can change them in CLAUDE.md at any time.
Rejected: asking before every file change (slow); fully silent autonomy (risky on contracts).

## D-016 · 2026-12-08 · CSS Modules with theme tokens
Status: active
Decision: component styles are CSS Modules next to the component. Colors, spacing and type are CSS custom properties in `ui/common/theme.css`. The theme is dark.
Why: built into Vite (no dependency), styles scoped per feature folder (no cross-stream collisions), and theming stays easy.
Rejected: Tailwind (long class strings in a canvas-like UI; another tool); CSS-in-JS (runtime cost, extra dependency).

## D-017 · 2026-12-08 · At most 4 tracks, at most 1 chord track
Status: active
Decision: a sketch has 1–4 tracks, of which at most one is a chord track. The chord lane always shows that track.
Why: principle 3 (small on purpose). One chord track gives a single, clear harmonic context for ghosts, auto-bass and Roman numerals.
A second chord layer can be made with Bake.
Rejected: unlimited tracks (that's a DAW); multiple chord tracks (an ambiguous harmonic context and a more complex lane UI).

## D-018 · 2026-12-08 · How project memory is organized
Status: active
Decision: `CLAUDE.md` holds the always-loaded brief. `docs/` holds the stable references (PRODUCT, ARCHITECTURE, PLAN,
this log, specs). `notes/` holds session memory (NEXT, the recent DECISIONS, append-only HISTORY), and only the hub edits it.
Streams keep their own `notes/streams/<ID>.md` instead.
Why: decisions and progress survive between sessions without bloating every session's context, and parallel streams never conflict on shared notes.
Rejected: everything in CLAUDE.md (too long, loaded every time); a recent-decisions list only (older reasoning would be lost).

## D-019 · 2026-12-08 · Chords are absolute letter names; the key never changes them
Status: active
Decision: chord text takes letter-name symbols only (`C`, `Am7`, `F#m7b5`, `C/E`). There is no Roman-numeral or scale-degree input.
The sketch key does not affect parsing, spelling or voicing, so changing it never rewrites or transposes the chords.
`parseProgression` takes `{ beatsPerBar }` only. The key still drives the in-key rows, chord-tone ghosts and scale snap.
Why: the user asked for it. Letters mean the same thing in every key, so there is nothing to translate while capturing an idea,
and a key change can't silently rewrite a progression. It also removes the open numeral convention question and shrinks the
parser contract and stream H.
Rejected: Roman numerals as a second input form (extra grammar, key-dependent parsing, and the scale- vs. major-relative ambiguity);
chords that follow key changes (a silent rewrite of what the user typed).
Amends: the wording about "numerals" in D-005 and "Roman numerals" in D-017 (the log stays append-only).

## D-020 · 2026-12-08 · UI features reach the engine and each other only through `ui/common`
Status: active
Decision: `ui/common` re-exports the engine types (`AudioEngine`, `EngineState`) and provides `useEngine()`/`useEngineState()`, plus a
focus registry: a feature calls `registerFocusTarget(name, fn)` and another asks with `focusTarget(name)`. This replaces the
earlier plan of stream A exporting `focusChordInput()` for the shell to call, which would have made `ui/shell` import `ui/chords`.
Why: ARCHITECTURE §3 forbids UI features importing each other, and `tests/architecture.test.ts` enforces it (it caught the engine-type import in M0).
The registry is a dozen lines and keeps keyboard shortcuts (`C` → chord text) possible without coupling the streams.
Rejected: letting `ui/shell` import `ui/chords` (couples the parallel streams); a global DOM id lookup (fragile, invisible to types).

## D-021 · 2026-12-08 · At most 6 tracks (was 4)
Status: active
Decision: a sketch has 1–6 tracks. The limit of one chord track from D-017 stays. `LIMITS.maxTracks` is 6, and track-select shortcuts are <kbd>1</kbd>–<kbd>6</kbd>.
Why: the user asked for it at the M0 contract review. Four leaves little room beyond chords, melody and bass; six allows a counter-line,
a pad, or a Baked chord layer. It is still small enough that every track fits on screen and no mixer is needed.
Rejected: unlimited tracks (that is a DAW, principle 3); keeping 4.
Amends: D-017 and the "at most 4 MIDI tracks" wording in D-001 and PRODUCT.md (the log stays append-only).

## D-022 · 2026-12-08 · Chords can also be clicked in; the picker writes into the chord text
Status: active
Decision: the chord lane gets a click-to-build chord picker next to the text input: 12 roots, a short row of qualities, an optional bass note,
and the current key's in-key chords shown as letters. Clicking appends a chord to the track's text and auditions it; with a chord block
selected it replaces that chord. The picker is only another way to edit the text: it splices the string (using the `src` ranges from
`parseProgression`) and calls `setChordText`. No model, store or engine contract changes. Stream A builds it, as its last item.
Why: the user asked for a manual way to make chords as well as text. Clicking is quicker for browsing and auditioning chords you can't
name yet, while typing stays quickest when you know the symbols. Keeping the text as the only stored form keeps D-006 intact: one source of
truth, trivial undo and storage, Bake unchanged. It also respects D-019, because changing the key changes the in-key row but never the text.
Rejected: storing hand-built chords as separate data or blocks (two sources of truth, and D-006 already rejected two-way sync);
picking individual pitches in the chord lane (that is the piano roll plus Bake); a Roman-numeral palette (D-019).
Amends: principle 4's wording "typed, not clicked" in PRODUCT.md and CLAUDE.md. Its rank is unchanged: text stays first.

## D-023 · 2026-12-08 · Chord picker semantics; voicing range is relative to the centre pitch
Status: active
Decision: (stream A) A root click in the picker appends a chord (free mode: one bar; bar mode: a new `| chord |`) or, with a chord block selected,
replaces that chord. <kbd>⌫</kbd>/<kbd>Delete</kbd> removes the selected chord together with the `-` holds that lengthened it. `%` copies and loop
repeats are not editable. Picker roots use sharp names (`pitchClassName`); flats are typed by hand. Open/closed is remembered in localStorage
(`ideaw.chordPicker`). A shortcut <kbd>Shift</kbd>+<kbd>C</kbd> to show/hide the picker is **proposed but not built yet**; the `Pick` button does it today.
Separately, the voicing range is relative to the centre pitch (centre −11 … +20), not a fixed [F3, C6].
Why: one click is one text splice (D-006, D-022). With a fixed range the octave control would only ever move chord 1.
Rejected: a bare key for the picker (clashes with note entry); a fixed voicing range.

## D-024 · 2026-12-08 · Engine scheduling: note-offs one tick early, live edits by reconcile, mono vs poly
Status: active
Decision: (stream B) Note-off events land one tick before a note's end, and notes under 2 ticks after clipping to the loop are dropped. A live
`setSketch` is `reconcile(held voices, new schedule, transport tick)`: release orphaned voices, attack notes that should already be sounding.
`lead` and `bass` are mono with glide on note tracks and a small poly synth on a chord track (`InstrumentOptions.polyphonic`).
`PolySynth.releaseAll` is not used: the instrument wrapper counts voices and releases each one. Mute/solo logic is the pure `isAudible` (solo wins
over mute) and applies as a 30 ms volume ramp, never `Channel.mute`, so it cannot click. `?debug=engine` is wired inside `createToneEngine`
(lazy import) with its own instruments, so `app/` needs no change. `renderOffline` still throws until stream F.
Why: back-to-back same-pitch notes (a chord change keeping a tone) and notes ending at the loop end then never depend on transport tie ordering;
a note drawn under the playhead is heard at once (ARCHITECTURE §6); a chord on a mono synth would collapse to one note; `releaseAll` leaves
voices flagged active and a later same-pitch release hits the stale entry, which leaves the new voice stuck.
Rejected: `triggerAttackRelease` per note (breaks mono overlap, cannot reconcile live edits); swapping at the next bar line (up to a bar of delay,
kept as the §6 fallback only).

## D-025 · 2026-12-08 · Piano roll: hand-rolled view store; a drag commits once on pointerup
Status: active
Decision: (stream C) Piano-roll view state (selection, snap, vertical scroll, last note length) is a small external store read with
`useSyncExternalStore` in `ui/pianoroll/viewState.ts`. A drag previews locally and commits once on pointerup, inside `beginGesture`/`endGesture`.
Why: `tests/architecture.test.ts` allows `zustand` only in `store/`; this keeps the roll's view state out of the document. One commit per drag
means one undo step and one engine rebuild (D-010) even with 200 notes.
Rejected: adding `zustand` to the allow table for a 40-line store (a contract change); calling `updateNotes` on every pointermove.

## D-026 · 2026-12-08 · Shortcuts are registered by each feature and matched on `KeyboardEvent.code`; per-track colour tokens
Status: active
Decision: (stream D) `ui/common/shortcuts.ts` owns one `window` keydown listener (ignored in text inputs except <kbd>Esc</kbd>). Each feature registers its own
bindings with `useShortcut(combo, run, opts)`; combos match on `KeyboardEvent.code`, so <kbd>Alt</kbd>+<kbd>1</kbd> works on a Mac. Per-track colours are theme
tokens `--track-1 … --track-6` (`trackColor(i)`), so the roll can tint notes to match. Clicking any control in a track row also selects that track.
Why: D-020 forbids features importing each other, so the shell owns the listener but not the bindings. A recognisable colour per track and
"M/S acts on the selected track" are faster to read and use.
Rejected: a shell-owned table of every feature's actions (it would import every feature).

## D-027 · 2026-12-08 · Chord blocks line up with the roll through the `--roll-gutter` theme token
Status: active
Decision: (hub, M1 integration) `--roll-gutter` in `ui/common/theme.css` is the chord blocks' left margin: the roll's key gutter (`GUTTER_W` = 56 px in
`ui/pianoroll/geometry.ts`) minus the chord lane's 12 px side padding = 44 px. Each block is drawn 2 px narrower than its span, for a visible gap.
`tests/e2e/m1-integration.spec.ts` guards the alignment. If either gutter or lane padding changes, change the token with it.
Why: streams A and C worked in parallel and each flagged the gap, but neither owned the other's side; a CSS variable keeps D-020 intact (no import).
Rejected: exporting `GUTTER_W` from the pianoroll to the chord lane (a feature import).

## D-028 · 2026-12-08 · The hub watches its streams; streams report back with `send_message` to `@parent`
Status: active
Decision: a stream session ends its last message with `READY TO MERGE` or `BLOCKED: <why>` and sends that line to `@parent` with `send_message`.
The hub does not rely on it: right after launching streams it schedules its own check-ins (`send_later`, about every 5 minutes), reads each stream with
`get_session`, and on completion integrates, tests and reports once (docs/PLAN.md § How to run a stream).
Why: in Phase 1 a clean finish notified nobody, the hub went idle, and the user had to ask "is it done?" half an hour after the streams finished (about 7 minutes).
The one thing only a person must do is land on `main` and run the listening checks.
Rejected: the hub waiting to be told (that makes the user the scheduler); relying on child messages alone (they can be missed).

## D-029 · 2026-12-08 · `ui/shell` may import `io`: the Export menu is the one UI edge into it
Status: active
Decision: (stream F) the Export menu lives in `ui/shell/ExportMenu.tsx`, mounted in the transport bar, and calls `io` (`downloadMidi`, `downloadWav`, `copyChordText`) directly.
`docs/ARCHITECTURE.md` §3 and `tests/architecture.test.ts` allow exactly that edge. Landed as an isolated `contract:` commit.
Why: it is the only UI that triggers file output, and D-020 forbids routing through another feature.
Rejected: passing callbacks down from `App.tsx` (a contract-file change per feature); putting the menu in `app/`.

## D-030 · 2026-12-08 · WAV bounces schedule absolute seconds in an `OfflineAudioContext`, not a Transport replay
Status: active
Decision: (stream F) `engine/offline.ts` builds the schedule with `buildSchedule`/`offTick` (so D-024's early note-offs apply), repeats the loop N times (1, 2 or 4),
adds a 2 s tail for pad releases and encodes 16-bit/44.1 kHz. It reuses the live instrument factories and master limiter. Headless Chromium renders it with no audio device,
so e2e checks a real WAV (header, length, non-silence).
Why: tempo is constant per sketch, so absolute time is simpler, deterministic and faster than real time.
Rejected: recording the live Transport (real-time, needs an audio device).

## D-031 · 2026-12-08 · MIDI export includes muted tracks; WAV honours mute and solo
Status: active
Decision: (stream F) MIDI exports every track, muted or not; notes past the loop are dropped and the last one is cut at the loop end. WAV follows `buildSchedule`.
Why: a graduated MIDI wants every part; a bounce should be what was heard. Revisit if it surprises.
Rejected: one rule for both formats.

## D-032 · 2026-12-08 · `?` is a placeholder chord slot; suggestions replace it on click
Status: active
Decision: (stream H) `?` in the chord text parses as a rest with no error. The lane shows 3 suggested next chords for the `?` under the caret (else the first `?`);
clicking one replaces the `?` in the text. `ChordText` gained an `onCaret` prop.
Why: text stays the one stored form (D-006), and one new token is the least new syntax.
Rejected: a popup that opens only when `?` is typed (breaks with paste and undo).

## D-033 · 2026-12-08 · Chord suggestions come from a small rule table on the previous chord's degree in the key
Status: active
Decision: (stream H) `suggestNext` (src/theory/suggest.ts) looks at the previous chord's root degree in the key (spec §6.8) and returns 3 common next chords. The key does not
affect parsing or voicing (D-019 holds). To extend: add a table row with a test row.
Why: tiny, predictable and testable beats clever for a sketchpad.
Rejected: Roman numerals (D-019); n-gram or learned models.

## D-034 · 2026-12-08 · "Fill bass" replaces the target track's notes, as one undo step
Status: active
Decision: (stream H) target = the selected bass-instrument track, else the first bass track, else the selected or first note track. It replaces that track's notes inside one gesture.
The bass is one pass tiled by `loopNotes` (shared with `renderChordTrack`). Styles: root-whole, root-8ths, root-fifth (root and +7 alternating each beat).
Why: the default selection is Melody and the default sketch has a Bass track; appending would duplicate notes on a second press.
Rejected: appending.
Known: if the chord track's own bass toggle is on, the bass is doubled; turn it off by hand.

## D-035 · 2026-12-08 · Live input is a React-free controller; the UI types its prop structurally
Status: active
Decision: (stream G) `input/controller.ts` (`createInput`) exposes `subscribe`/`getSnapshot` and has no React. `ui/shell/RecordButton` takes a structural `RecordSource` prop.
`app/main.tsx` creates the controller and `app/App.tsx` joins the two (isolated `contract:` commit, no API change; `TransportBar` takes `children`).
Why: UI features may not import `input/` (ARCHITECTURE §3), and `input/` may not import React or `ui/common`; `app/` is the only place they meet.
Rejected: a store slice for record state (nobody else needs it, and it would be a contract change).

## D-036 · 2026-12-08 · Keys mode is an explicit toggle (Shift+K) and swallows the piano letters while on
Status: active
Decision: (stream G) `A S D F G H J K` (white keys, C4–C5), `W E T Y U` (black keys) and `Z`/`X` (octave) play the selected note track only while keys mode is on.
Its listener runs in the capture phase, ahead of the shortcut registry. Modified keys (Ctrl, ⌘, Alt, Shift) always pass through.
Why: letters are shortcuts (<kbd>M</kbd>, <kbd>S</kbd>, <kbd>K</kbd>…), so an always-on keyboard would fight them.

## D-037 · 2026-12-08 · A recorded take is committed on stop or disarm, quantized then, as one undo step
Status: active
Decision: (stream G) while recording, notes sound live through `startNote` but are not written to the sketch. On stop or disarm the take is quantized (start and end each snap to the nearest
grid line, minimum one step; a start rounding to the loop end wraps to 0; a held note is cut at the loop end) and merged in one gesture. A take that runs several passes layers (overdub);
a note with the same pitch and start as an existing one replaces it. The count-in is one bar of clicks, time-based.
Why: PLAN.md asks for one undo step per take; live commits would flood history and rebuild the schedule per note.
Known: the quantize grid is fixed at an eighth (not the roll's snap); the count-in turns Click off afterwards because the metronome state is in `TransportBar`, not readable.

## D-038 · 2026-12-08 · Roll-only shortcuts use Alt + physical key; view toggles are global, selection tools need the roll focused
Status: active
Decision: (stream I) Alt+S scale snap, Alt+D draw mode, Alt+G chord ghosts work anywhere except a text box. With the roll focused: Alt+↑/↓ scale step, Alt+R reverse, Alt+I invert,
Alt+[ / ] halve or double durations, Alt+F fill loop.
Why: plain letters are taken (M, S, K, R, C are global) and Alt+digits already mean snap.
Rejected: plain letters (collide with mute, solo and record); Shift (collides with the octave nudge).
Known: clicking a toolbar button moves focus off the roll, so press Esc or click the roll again before using the selection keys.

## D-039 · 2026-12-08 · Scale snap moves the grabbed note to the nearest in-key pitch; a multi-note drag shifts everyone by the same amount
Status: active
Decision: (stream I) with scale snap on, new, drawn and moved notes land on the nearest in-key pitch (ties pull down). When several notes move, only the grabbed note is snapped
and the rest shift by the same semitones, so chords keep their shape. ↑/↓ become scale-degree steps while it is on.
Why: snapping each note would break the intervals of a dragged chord or motif.
Rejected: snapping every note independently.

## D-040 · 2026-12-08 · "Fill loop" repeats the selection in a unit of its span rounded up to a whole beat
Status: active
Decision: (stream I) copies that would start past the loop end are dropped and the last copy is trimmed to the loop.
Why: whole bars surprise you for a 3-beat motif.
Rejected: repeating in whole bars.

## D-041 · 2026-12-08 · Draw mode steps by the note length and commits once on pointerup
Status: active
Decision: (stream I) click-drag paints notes at the chosen length preset, else the snap step, and the whole stroke is one undo step (same rule as D-025). Length presets: Snap, 1/16, 1/8, 1/4, 1/2, 1/1.
Why: one gesture, one undo step, one engine rebuild.

## D-042 · 2026-12-08 · Closing the tab also writes a synchronous `localStorage` copy; the next boot uses it if it is newer
Status: active
Decision: (stream E) next to the IndexedDB write, `pagehide` writes `ideaw:pending-sketch` to `localStorage`. The next boot prefers it when it is newer, then removes it once the IndexedDB write has succeeded.
Why: an IndexedDB write started in `pagehide` lost the race with a reload in e2e (the edit was gone); a `localStorage` write is synchronous.
Rejected: waiting for the debounce (loses the last 500 ms); `beforeunload` prompts.

## D-043 · 2026-12-08 · Startup is async: `main.tsx` awaits `bootSketchbook` and renders with `flushSync`
Status: active
Decision: (stream E, `contract:` commits) the first render waits for the sketchbook to open the right sketch. `flushSync` installs the shortcut listeners before the first paint. E2E specs wait for `app-layout`
after `goto` before reading `window.__ideaw`.
Why: no flash of a default sketch; without `flushSync` an early key press could be lost (seen as e2e flakes).
Rejected: render first and swap the sketch later (flash, and the undo history would need clearing).

## D-044 · 2026-12-08 · An imported sketch whose id already exists gets a new id; import never overwrites
Status: active
Decision: (stream E) JSON import validates and migrates each sketch, and gives it a fresh id when the id is already in the sketchbook.
Why: import must not lose work (principle 5).

## D-045 · 2026-12-08 · Delete is immediate and undoable for 7 s from memory
Status: active
Decision: (stream E) deleting removes the sketch from storage at once and keeps it in memory for a 7-second Undo toast; Undo writes it back. Closing the tab inside the 7 s makes the delete final.
Why: no tombstones in storage.

## D-046 · 2026-12-08 · Opening a sketch clears the undo history
Status: active
Decision: (stream E) opening goes through `loadSketch`, which resets history; history is per session, not per sketch. Renaming the open sketch is one undo step; renaming another one writes straight to storage.

## D-047 · 2026-12-08 · Phase 3 is "quick wins": tap tempo, sketch switcher, velocity lane, idea generator, plus the known leftovers
Status: active
Decision: (hub, chosen by the user) three streams, J Quick capture (shell, sketchbook, common, tracks, input), K Velocity (piano roll), L Ideas (theory, chords). The leftovers from `notes/NEXT.md` are folded into the stream that owns each folder instead of one cross-cutting "fixes" stream. No contract change is planned; the hub wires `main.tsx` at integration (`getGrid` from the roll's snap, `getMetronome` from the metronome state). J and K meet through one rule: a handler that handled a key calls `preventDefault`, and the shortcut registry ignores `defaultPrevented` events.
Why: they are the backlog items with the best "does it make sketching faster?" ratio and need no contract change. A cross-cutting fixes stream would have touched every other stream's files and conflicted with them.
Rejected: drums and swing/humanize now (a schema change and an engine and export change, so a contract review first); A/B variations (breaks "one loop", principle 3); share by URL (the product is single-user); touch layout (out of v1); sampled piano (many MB; principle 1: capture beats polish); PWA (a new dependency, no pressing need). All stay in the backlog.

## D-048 · 2026-12-08 · The chord picker starts closed; Shift+C toggles it
Status: active
Decision: (the user chose it) with no saved preference the picker is closed, and <kbd>Shift</kbd>+<kbd>C</kbd> shows or hides it. This accepts the shortcut that D-023 proposed. An existing `ideaw.chordPicker` value in `localStorage` still wins.
Why: principle 4 (typing is the fast path); the open picker took about a third of the screen.
Rejected: open by default (hides the roll for the sake of discoverability); a bare key (clashes with note entry, D-023).

## D-049 · 2026-12-08 · A tap-tempo session is one undo step that closes after a 2 s pause
Status: active
Decision: (stream J) the first tap opens an undo gesture and a pause over 2 s (or unmounting) closes it, so a whole run of taps is one step. BPM is the mean of the last four intervals, clamped to 40–240; it needs two taps. Any other edit made during the 2 s joins the same undo step, like inside a drag.
Why: undo should take back "the tempo I just tapped", not each tap.

## D-050 · 2026-12-08 · The metronome state lives in `ui/common`, is remembered, and the input reads it through `getMetronome`
Status: active
Decision: (stream J) `ui/common/metronome.ts` is a tiny external store (`useMetronome`, `getMetronome`, `setMetronome`) saved in `localStorage` as `ideaw.metronome`. The Click button and <kbd>K</kbd> use it; `createInput` takes `getMetronome` (replacing `metronomeAfterCountIn`) and `main.tsx` wires it, so the count-in gives the click back as the user had it.
Why: `input/` may not import UI, and the store contract was left alone (D-047). Rejected: a store slice (a contract change for one boolean).

## D-051 · 2026-12-08 · Velocity drag is relative and moves the whole selection as a group
Status: active
Decision: (stream K) grab a bar anywhere and drag; every selected note (or the one grabbed, if it isn't selected) moves by the same number of steps, clamped as a group so offsets survive at 1 and 127. One drag is one undo step (D-025). Among bars stacked at one start (chord notes), the bar whose top is nearest the pointer is grabbed.
Why: a chord's internal dynamics survive an edit; the quieter bars stay reachable. Rejected: set-to-pointer-height (jumps on grab, flattens dynamics); topmost-wins.

## D-052 · 2026-12-08 · Chord-tone ghosts reach ±12 semitones around the track's home pitch and hide while the chord track is muted
Status: active
Decision: (stream K) the home pitch is C5 for a melody and C2 for a bass (`GHOST_REACH`). Ghosts follow the chord track's mute, so the roll shows what you hear.
Why: the ghosts used to tint every octave into a solid wall. Rejected: following the voiced octaves (targets vanish when the voicing moves) and all octaves.

## D-053 · 2026-12-08 · The velocity lane is off by default and remembered; Esc in the roll only claims the key when it cleared a selection
Status: active
Decision: (stream K) `ideaw.velocityLane` in `localStorage` (`on`/`off`), toggled by <kbd>Alt V</kbd> from anywhere but a text box. Every roll handler that handles a key calls `preventDefault`, and Esc does so only when it cleared a selection, so an idle Esc still reaches the global registry.
Why: velocity is polish (principle 1); it must not take roll height unasked. This is the J↔K rule of D-047.

## D-054 · 2026-12-08 · <kbd>Shift I</kbd> rolls an idea; it replaces chords and melody in one undo step and never starts playback
Status: active
Decision: (stream L) <kbd>Shift I</kbd> or the `Idea` button writes a new progression into the chord track and a melody into the target note track (the selected note track, else the first non-bass one, else the first note track), then selects that track. <kbd>Shift</kbd>+click rerolls only the melody. It doesn't start or stop playback.
Why: free in the shortcut table and in keys mode (plain letters only); next to <kbd>Shift C</kbd>. Rejected: <kbd>Alt I</kbd> (the roll's "invert"), a bare letter, auto-play (surprising; audio may be locked).

## D-055 · 2026-12-08 · Idea generator rules: one diatonic chord per bar, a two-bar phrase with chord tones on strong beats
Status: active
Decision: (stream L, docs/specs/chord-text.md §8) 15 diatonic progression rows, one chord per bar over four bars (1–3 bars spread the four chords inside them; 4+ rely on the lane's loop fill); keys are transpositions in sharp spellings. The melody is a two-bar phrase from small rhythm-cell tables, chord tones on strong beats (the downbeat, and beat 3 in 4/4), mostly stepwise by a per-phrase contour, range C4–C6, ending on a chord tone. A seed makes it exact for tests.
Why: musically safe and singable first; tuned by ear later (the tables are in `src/theory/idea.ts`, a test row each). Rejected: learned or n-gram models (same as D-033).

## D-056 · 2026-12-08 · The chord textarea sends Ctrl/⌘ Z, Shift+Ctrl/⌘ Z and Ctrl/⌘ Y to the store's history
Status: active
Decision: (stream L) intercepted on `keydown`, plus `beforeinput` `historyUndo`/`historyRedo` for the context menu, so the textarea's native undo stack can't diverge from the store's.
Why: `keydown` is needed because Chrome sends no `historyRedo` once the native stack is bypassed.
