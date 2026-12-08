# Stream F: Export (MIDI, WAV, chord text)
Branch: ws/f-export · Started: 2026-12-08 · Status: ready to merge (needs the `contract:` commit to land first)

## Checklist
- [x] MIDI: one track per sketch track (chord tracks baked with `renderChordTrack`), tempo and meter meta events, track names, GM program hints; file `<sketch name>.mid`.
- [x] WAV: `engine.renderOffline(sketch, loops)` implemented in `engine/offline.ts` (same instrument factories and master limiter as live) → 16-bit/44.1 kHz encoder → download; loops 1, 2, 4.
- [x] Copy the chord text to the clipboard.
- [x] Export menu (<kbd>Ctrl/⌘ E</kbd>), in the transport bar.
- [x] Tests: MIDI round trip (`io/midi.test.ts`), WAV header/length/clipping (`io/wav.test.ts`), e2e `tests/e2e/export.spec.ts` (MIDI download, clipboard, Esc, and a real-engine WAV download checked for header, length and non-silence). Manual F5 in a real DAW: left for the user.

## Log
- 2026-12-08: `src/io/` (midi, wav, download, index with `downloadMidi`, `downloadWav`, `copyChordText`), `src/engine/offline.ts`, `ExportMenu.tsx` + CSS.
- Offline render schedules absolute seconds (constant tempo, no Transport), reuses `buildSchedule` and `offTick` (D-024's early note-off), repeats the loop N times, adds a 2 s tail for pad releases. Muted/soloed tracks follow `buildSchedule` (what you hear is what you get). MIDI exports every track, muted or not, with notes past the loop dropped and the last cut at the loop end (§5).
- e2e proved headless Chromium renders offline without an audio device, so the WAV path is tested for real, not only with the fake engine.

## Proposed decisions (the hub numbers them at merge)
- **ui/shell may import `io`** (the only UI edge into it). Why: the Export menu is the one UI that triggers file output and D-020 forbids routing through another feature. Rejected: passing callbacks down from `App.tsx` (a contract-file change per feature) and putting the menu in `app/`.
- **WAV renders with absolute-time scheduling in an `OfflineAudioContext`, not a replay of the Transport.** Why: tempo is constant per sketch, so it is simpler, deterministic and faster than real time.
- **MIDI exports muted tracks too; WAV honours mute/solo.** Why: a graduated MIDI wants every part, a bounce wants what was heard. Revisit if it surprises.

## Contract change requests
- DONE as an isolated commit: `contract: let ui/shell import io, mount an ExportMenu slot in the transport bar`. It edits `tests/architecture.test.ts`, `docs/ARCHITECTURE.md` §3, `src/ui/shell/TransportBar.tsx` (one import + one line) and adds an `ExportMenu` placeholder. No type or API changes. **Cherry-pick it to `main` first.**

## Outside my owned paths (small, no contract)
- `src/engine/tone.ts`: `renderOffline` now points at `offline.ts` (was a throwing stub). Two lines.

## Handoff / known issues
- Listening/DAW checks for the user: (1) export WAV ×2 and compare to live playback (levels, pad tails not cut off); (2) F5: open the `.mid` in Ableton/Logic: tempo, 4/4 or 3/4, one track per sketch track, chords as notes, track names; (3) GM programs are only hints, many DAWs ignore them.
- The JSON backup/import in PRODUCT.md's export line belongs to stream E (persistence), not here.
- The Export menu has no key navigation beyond Tab/Esc/Enter. Fine for a sketchpad.
- WAV rendering blocks nothing but shows only "Rendering WAV…"; a long sketch (32 bars × 4 loops) takes a few seconds.
