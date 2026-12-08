# IDEAW — Product

> **Idea + DAW.** A tiny, instant, browser-based sketchpad for musical ideas:
> type a chord progression, draw a melody over it, loop it, keep it, and export it to a real DAW.

## Who and why

- **User:** me, one person, on a desktop browser. No accounts, no sharing, no team.
- **Problem:** a real DAW (Ableton, Logic) is slow to open and pulls you into sound design and
  mixing before the idea is down. Ideas get lost in that gap.
- **Bet:** a tool that does *only* the first 5 minutes of an idea (harmony, melody, a loop) and
  does it with almost no friction will catch more ideas. Anything worth finishing moves to the real DAW.

## Product principles (ranked; when two conflict, the higher one wins)

1. **Capture beats polish.** Hearing the idea quickly matters more than how good it sounds.
2. **Sound in seconds.** From opening the app to a loop playing takes under 10 seconds. No setup
   dialogs, no loading screens. A new sketch comes pre-filled and plays on <kbd>Space</kbd>.
3. **Small on purpose.** At most 6 MIDI tracks, built-in synths, one loop. Mixing, sound design and
   arrangement belong in the real DAW. Test for every feature: *does it make sketching faster?*
4. **Text is an instrument.** Chords are typed first: `| Dm7 G7 | Cmaj7 |`. If typing is
   faster than clicking for something, offer a text input. A click-to-build chord picker is welcome, but it writes into that same text (D-022).
5. **Never lose an idea.** Every change autosaves, everything can be undone, and export is one click.
6. **Keyboard first.** Every common action has a shortcut. The mouse is for drawing notes.
7. **Graduate ideas out.** Every sketch exports cleanly (MIDI per track, WAV) to a real DAW.

## Vocabulary

| Term | Meaning |
|---|---|
| **Sketch** | One idea: a single loop (1–32 bars) with tempo, key, meter and up to 6 tracks. |
| **Sketchbook** | All saved sketches (stored in the browser). |
| **Chord track** | A track whose content is a chord progression stored as text, typed or built with the chord picker. Max 1 per sketch. |
| **Chord picker** | Click-to-build chord entry under the chord text: root + quality, an optional bass note, and the key's in-key chords. It edits the text (D-022). |
| **Note track** | A track edited in the piano roll (melody, bass, counter-line). |
| **Melody maker** | The piano roll plus melody helpers (scale highlight, chord-tone guides, scale snap). |
| **Bake** | Turn a chord track's generated notes into an editable note track. |

## Scope

### In v1

- **Sketch:** one loop, 1–32 bars (default 4), BPM 40–240 (default 100), 4/4 or 3/4, key (12 tonics × major/minor).
- **Tracks:** up to 6. The default sketch has **Chords** (text, *keys*), **Melody** (piano roll, *pluck*) and **Bass** (piano roll, *bass*).
- **Chord track:** text progression → voiced chords with smooth voice leading; invalid tokens are underlined inline
  and played as rests. Chords are letter names (`Am7`, `F#`), never key-relative; changing the key doesn't change them. Grammar: [`specs/chord-text.md`](specs/chord-text.md).
- **Chord picker:** a click-to-build alternative to typing (D-022). Pick a root and a quality, or one of the key's in-key chords → it is appended to the text and auditioned;
  with a chord block selected it replaces that chord, and <kbd>⌫</kbd> removes it. It only edits the text, so undo, Bake and export work unchanged.
- **Piano roll:** draw, move, resize, delete, select, duplicate and transpose notes; snap 1/4, 1/8, 1/16 or 1/8T; click to hear a note; playhead.
- **Transport:** play/stop (always loops), BPM (type, drag or tap a tempo), loop length, meter, key, metronome (remembered).
- **Track controls:** instrument preset, volume, mute, solo, rename, add/remove.
- **Sketchbook:** autosave, list by last edited, new, duplicate ("variation"), rename, delete. Reopens the last sketch. <kbd>Ctrl/⌘ K</kbd> jumps to another sketch by name.
- **Export:** MIDI (one MIDI track per sketch track; chords baked), WAV (N loops), JSON backup and import.
- **Helpers:** scale-row highlight, chord-tone ghosts behind the melody, scale snap, auto-bass from chords,
  chord rhythm patterns, computer-keyboard and Web MIDI note input with recording, a velocity lane under the roll (off by default),
  and a random idea generator (a progression plus a melody in the sketch's key; one undo step, D-047).

### Out of v1 (do not build; send these to the real DAW)

- Audio recording, audio clips, vocals, sample import
- Plugins (VST/AU), effect chains, mixer, automation, sends
- Multi-section song arrangement or a timeline longer than one loop *(A/B variations are on the backlog)*
- Accounts, cloud sync, collaboration
- Mobile-first or touch-first UI (target: latest desktop Chrome)
- Notation or score view

New feature ideas go into the backlog in [`PLAN.md`](PLAN.md#backlog-phase-3), not into code.

## Core flows (acceptance level; e2e tests are written against these)

| # | Flow | Pass when |
|---|---|---|
| F1 | **Instant sketch** | Open the app → the last sketch (or a new default sketch) is shown → <kbd>Space</kbd> plays the `C Am F G` loop within 10 s of page load. |
| F2 | **Chords by text or click** | Focus the chord lane (<kbd>C</kbd>), type `\| Dm7 G7 \| Cmaj7 \|` while playing → the sound follows within one bar, without stopping. Bad tokens are underlined. Or click a root and quality (or an in-key chord) in the chord picker → it is appended to the text, heard at once, and undoable. |
| F3 | **Melody** | Select Melody (<kbd>2</kbd>) → click in the piano roll to add notes, drag to move or resize → heard on the next loop. In-key rows are highlighted; undo/redo works per gesture. |
| F4 | **Keep** | Close the tab and reopen → the sketch is exactly as left. The sketchbook lists every sketch, newest first. |
| F5 | **Graduate** | Export MIDI → the file opens in Ableton or Logic at the right tempo, with one track per sketch track and the chords as notes. |
| F6 | **Play it in** | Arm record, play notes on the computer keyboard or a MIDI keyboard over the loop → the notes land quantized in the selected track. |

## Screen layout

```
┌──────────────────────────────────────────────────────────────────────────────────┐
│ IDEAW  Sketch 12-08 21:14 ▾ │ ▶ ■ │ 100 BPM │ 4/4 │ C major │ 4 bars │ ◉ click │ ⤓ Export │
├────────────────┬─────────────────────────────────────────────────────────────────┤
│ 1 Chords  keys │ │ C            │ Am           │ F            │ G            │   │ ← chord blocks (timeline-aligned)
│   M S ───●──   │ ⌨ | C | Am | F | G |                                            │ ← chord text input
├────────────────┼─────────────────────────────────────────────────────────────────┤
│▸2 Melody pluck │ C5 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│   M S ───●──   │ B4 ▓▓▓▓▓     ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │ ← piano roll for the
│ 3 Bass   bass  │ A4 ░░░░░░░░░░░▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │   selected note track
│   M S ───●──   │ G4 ░░░░░░░░░░░░░░░░░░░░░░░░▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░░ │   (playhead, ghosts,
│ + Add track    │ ...                                     snap: 1/8 ▾  zoom ─●─   │    scale highlight)
└────────────────┴─────────────────────────────────────────────────────────────────┘
```

- The **chord lane is always visible**: it is the harmonic context for everything else.
- The **chord picker** sits under the chord text input (roots, qualities, in-key chords). It **starts closed**; <kbd>Shift</kbd>+<kbd>C</kbd> or the `Pick` button shows and hides it, and a saved choice wins (D-048).
- The **piano roll shows the selected note track**. The chord lane and piano roll share one horizontal zoom and scroll, so bars line up.
- Visual direction: dark, compact and calm, like a hardware groovebox rather than a full DAW. No modal dialogs on the main path.

## Default sketch

| Field | Value |
|---|---|
| Name | `Sketch MM-DD HH:MM` (local time of creation) |
| Tempo / meter / length | 100 BPM, 4/4, 4 bars |
| Key | C major |
| Tracks | Chords `C Am F G` (keys) · Melody, empty (pluck) · Bass, empty (bass) |

## Keyboard shortcuts (initial set)

| Key | Action | Key | Action |
|---|---|---|---|
| <kbd>Space</kbd> | Play / stop | <kbd>Ctrl/⌘ Z</kbd>, <kbd>⇧ Ctrl/⌘ Z</kbd> | Undo, redo |
| <kbd>1</kbd>–<kbd>6</kbd> | Select track | <kbd>C</kbd> | Focus chord text |
| <kbd>M</kbd> / <kbd>S</kbd> | Mute / solo selected track | <kbd>K</kbd> | Metronome on/off |
| <kbd>Del</kbd> / <kbd>⌫</kbd> | Delete selected notes | <kbd>Ctrl/⌘ D</kbd> | Duplicate selection |
| <kbd>↑</kbd><kbd>↓</kbd> / <kbd>⇧↑</kbd><kbd>⇧↓</kbd> | Transpose a semitone / an octave | <kbd>←</kbd><kbd>→</kbd> | Nudge by the snap value |
| <kbd>Alt 1</kbd>–<kbd>Alt 4</kbd> | Snap 1/4, 1/8, 1/16, 1/8T | <kbd>Ctrl/⌘ E</kbd> | Export menu |
| <kbd>R</kbd> | Arm or disarm recording | <kbd>Alt N</kbd> | New sketch |
| <kbd>T</kbd> | Tap tempo (tap the beat; a pause of 2 s starts over) | <kbd>Ctrl/⌘ K</kbd> | Quick sketch switcher (works in text fields) |
| <kbd>Alt V</kbd> | Show or hide the velocity lane | <kbd>⇧ I</kbd> | Roll a random idea (<kbd>⇧</kbd>+click `Idea` rerolls only the melody) |
| <kbd>⇧ C</kbd> | Show or hide the chord picker | | |

Shortcuts are ignored while a text input has focus, except <kbd>Esc</kbd>, which leaves the input.
