# Stream G: Live input
Branch: ws/g-input · Started: 2026-12-08 · Status: ready to merge (after the `contract:` wiring commit lands on `main`)

## Checklist
- [x] Computer keyboard as an instrument: `A S D F G H J K` white keys (C4–C5), `W E T Y U` black keys, `Z`/`X` octave down/up; plays the selected note track through `startNote`/`stopNote`. Only active in keys mode (toggle: <kbd>⇧K</kbd> or the Keys button), so it doesn't fight shortcuts.
- [x] Web MIDI input: device picker (access is requested on the first click on the picker, never on load), note on/off, velocity, unplug handling. Hidden where Web MIDI doesn't exist.
- [x] Recording: <kbd>R</kbd> arms; the next Play (or arming while already playing) starts a one-bar count-in with the click on; then it records while looping; stop or disarm commits the take, quantized, as one undo step; overdub merge.
- [x] Tests: pure recorder (`recorder.test.ts`), key and MIDI maps, controller with the fake engine (`controller.test.ts`), e2e with simulated key events (`tests/e2e/g-input.spec.ts`).

## Log
- 2026-12-08: `src/input/`: `recorder.ts` (pure: raw events → quantized notes, `mergeTake`), `keyboardMap.ts`, `midiMessage.ts`, `midi.ts` (Web MIDI behind a small structural interface), `controller.ts` (`createInput`: subscribe/getSnapshot, no React), `index.ts`.
- 2026-12-08: `ui/shell/RecordButton.tsx` (+css): Rec button with states idle/armed/count-in/recording, Keys toggle, MIDI picker. It takes a structural `RecordSource` prop, because UI may not import `input/`.
- 2026-12-08: wiring in one isolated `contract:` commit (see below).

## Design notes
- A take is committed when it ends (Stop, disarm), not live: one undo step (`beginGesture`…`endGesture` around deletes and adds), and no engine rebuild per note. Notes play live through `startNote` while recording.
- Notes land at their loop position, so a take that runs several passes layers (overdub). A note with the same pitch and start as an existing one replaces it; nothing else is touched.
- Quantize: start and end each snap to the nearest grid line, min one step; a start rounding to the loop end wraps to 0; a held note is cut at the loop end.
- The count-in is time-based (one bar at the sketch's BPM, by `setTimeout`), not position-based, so it also works from "armed while playing". The take starts mid-loop; the bars before it are filled on the next pass.
- Target track: the selected note track, else the first note track (a chord track can't be played into). Resolved at each note-on.

## Proposed decisions (the hub numbers them at merge)
- Live input is a React-free controller (`input/controller.ts`) with `subscribe/getSnapshot`; `ui/shell/RecordButton` types its prop structurally. Why: UI features may not import `input/` (ARCHITECTURE §3), and `input/` may not import React or `ui/common`; `app/` joins them. Rejected: a store slice for record state (no one else needs it, and it would be a contract change).
- Keys mode is an explicit toggle (<kbd>⇧K</kbd>), and while on, its listener runs in the capture phase and swallows the piano letters before the shortcut registry. Why: letters are shortcuts (<kbd>M</kbd>, <kbd>S</kbd>, <kbd>K</kbd>…); modified keys (Ctrl/⌘/Alt/⇧) always pass through.
- A take is committed on stop/disarm as one undo step, quantized to the grid then. Why: PLAN.md ("one undo step per take"); live commits would flood history and rebuild the schedule per note.

## Contract change requests
- DONE as an isolated commit `contract: wire live input into the app` (no API change to existing exports): `app/main.tsx` creates the controller, `app/App.tsx` takes a `record` prop and puts `<RecordButton>` in `<TransportBar>`, `TransportBar` accepts `children`, `ui/shell/index.ts` exports `RecordButton`. Cherry-pick it to `main` first.

## Handoff / known issues
- Listening checks for the user (no audio in the cloud): (1) Keys mode: A–K play the selected track, no stuck note on key-up or on switching keys mode off; (2) Rec → Space: one bar of clicks, then your notes sound and land on the beat in the roll after Stop; (3) a MIDI keyboard: velocity is audible, unplugging doesn't leave a note stuck; (4) a second take on a loop layers over the first.
- Quantize grid is fixed at an eighth (the roll's default snap). Wiring it to the roll's snap needs `useRoll`/`snapTicks` exported from `ui/pianoroll/index.ts` (stream I's folder) and `getGrid` passed in `main.tsx`.
- The count-in forces the metronome on and then off; the app's metronome state lives in `TransportBar` React state and isn't readable, so a user who had Click on will find it off after the count-in. Fix when the metronome moves into the store or `ui/common` (option `metronomeAfterCountIn` exists).
- The fake engine's `getPositionTicks()` is always 0; e2e overrides it on `window.__ideaw.engine`.
- Not done (not requested): velocity from the computer keyboard is fixed at 100; no latency compensation for recorded notes.
