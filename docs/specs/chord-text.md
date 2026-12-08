# Spec: chord text (v1)

Owner: stream **A (chords)**; Roman numerals and patterns: stream **H (harmony helpers)**.
The examples table at the bottom is the source of unit-test fixtures. If behavior changes, change this spec first.

Goal: write a progression as fast as you would on a napkin. The parser is forgiving: it never throws,
an invalid token becomes a rest with an inline error, and every input maps to exactly one timeline.

## 1. Tokens

Tokens are separated by whitespace (spaces, tabs, newlines).

| Token | Meaning |
|---|---|
| `\|` | Bar line |
| chord symbol | e.g. `C`, `Am7`, `F#m7b5`, `C/E` (§3) |
| Roman numeral | e.g. `I`, `vi`, `V7/ii`, `bVII` (§4, phase 2) |
| `-` | **Hold**: extend the previous chord by one slot. At the very start it acts as a rest. |
| `_`, `NC`, `N.C.` | **Rest** for one slot |
| `%` | **Repeat the previous bar**. Must be alone in its bar. |
| `//` … end of line | Comment, ignored |

`-` alone is a hold, while `-` inside a symbol means minor (`C-7`). Because tokens are whitespace-separated, the two never clash.

## 2. Modes and timing

- **Free mode** (the text contains no `|`): every token is one bar long. `C - - - F` is C for 4 bars, then F for 1 bar.
- **Bar mode** (the text contains at least one `|`): `|` separates bars. Text before the first `|` and after the last `|`
  counts as a bar if it is not empty. Empty bars (`||`, `| |`) are ignored; use `_` for a silent bar.
- **Slots:** the tokens inside a bar split it evenly. Slot *i* of *n* starts at `round(i × ticksPerBar / n)`.
  At most 16 slots per bar; beyond that you get an error and the extra tokens are dropped.
- Holds merge into the previous event and extend its duration, across bar lines too. Rests produce no event.
- `%` copies the previous bar's events, shifted by one bar.
- **Progression length** = number of bars × `ticksPerBar` (`PPQ × beatsPerBar`).
- **Loop fill** (in `renderChordTrack`, not in the parser): the progression repeats to fill `sketch.lengthBars`
  and is cut off if it is longer. The chord lane then hints "progression is 8 bars, loop is 4: extend?".

## 3. Chord symbols

`ROOT QUALITY? ( "/" BASS )?`

- **ROOT**: `A`–`G`, case-insensitive (`am7` = `Am7`), with an optional `#`, `b`, `♯` or `♭`. Only the root letter is
  case-insensitive. Quality letters are case-sensitive: `M7` = maj7, `m7` = minor 7.
- **BASS**: a note name (same rules as the root). The bass plays as the lowest note when `voicing.bass` is on.
- **QUALITY** aliases (normalize them, then resolve with `tonal`'s `Chord.get`):

| You type | Chord |
|---|---|
| *(none)*, `maj`, `M` | major |
| `m`, `min`, `-` | minor |
| `dim`, `°`, `o` | diminished |
| `aug`, `+` | augmented |
| `5` | power chord (root + 5th) |
| `sus2`, `sus4`, `sus` (= sus4) | suspended |
| `6`, `m6`, `69` | sixth chords |
| `7` | dominant 7 |
| `maj7`, `M7`, `Δ`, `Δ7`, `ma7` | major 7 |
| `m7`, `min7`, `-7` | minor 7 |
| `mMaj7`, `m(maj7)`, `-Δ7` | minor-major 7 |
| `m7b5`, `ø`, `ø7`, `-7b5` | half-diminished |
| `dim7`, `°7`, `o7` | diminished 7 |
| `7sus4`, `7sus` | dominant 7 sus4 |
| `add9`, `add2`, `madd9` | add chords |
| `9`, `maj9`, `m9`, `11`, `m11`, `13`, `maj13`, `m13` | extended |
| `7b9`, `7#9`, `7#11`, `7b5`, `7#5`, `aug7`, `7alt` (= 7#9b13) | altered dominants |

An unknown quality or root gives the error `Unknown chord "Cxyz"`. The slot becomes a rest.

## 4. Roman numerals (phase 2, stream H)

- Degrees are **relative to the sketch key's own scale**: in A minor, `VI` = F and `VII` = G.
  *(Open question for the user: some people prefer major-scale-relative numerals, where A minor's F would be `bVI`. This spec defaults to scale-relative.)*
- The case of the numeral sets the triad quality: upper case = major, lower case = minor. `°`/`o` = diminished, `+` = augmented.
- Quality suffixes from §3 apply: `V7`, `ii7`, `IVmaj7`, `viiø7`.
- Accidental prefixes `b`/`#` move the degree: `bVII`, `#iv°`.
- **Secondary chords:** `X/Y`, where Y is a numeral, means "X of Y": `V/V` in C = D, `V7/ii` = A7.
  Slash-bass inversions are *not* supported in numeral form; use letter names for those.
- Detection: a token is a numeral if it matches `^[b#♭♯]?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(?![a-z])`
  plus a quality, so `bVII` is a numeral and `bb` is a B♭ chord.

## 5. Output

```ts
parseProgression(text, { beatsPerBar, key }) → { events: ChordEvent[]; bars: number; errors: ParseError[] }
ChordEvent = { symbol, root, bass /* PitchClass | null */, pitchClasses, start /* Tick */, duration /* Tick */, src: [from, to) }
ParseError = { message, src: [from, to) }   // src = character range in `text`, used for underlining
```

## 6. Voicing (`voiceProgression`, then `renderChordTrack`)

Deterministic: the same input always gives the same notes.

1. **Upper voices** hold every chord pitch class except the slash bass. If there are more than 4, drop in this
   order: the 5th, then the 11th (in 13 chords), then the root (only if `voicing.bass` is on), until 4 are left.
2. **First chord:** of all close-position inversions, use the one whose average pitch is closest to the center pitch
   `12 × (voicing.octave + 1) + 4` (octave 4 → E4 = 64).
3. **Each next chord:** of all close-position inversions and octave shifts with every upper voice in `[F3=53, C6=84]`,
   use the one that moves the voices the least (sum of |semitone moves|, voices matched in sorted order).
   On a tie, use the one nearest the center pitch.
4. **Bass** (if `voicing.bass` is on): the slash bass or the root, in the one-octave window `[E2=40, D#3=51]`.
5. **Velocity**: 85 for upper voices, 95 for the bass. **Duration**: the full event duration (the engine handles retriggering).
6. **Patterns** (phase 2, stream H). The bass always plays the full event:
   - `block`: one chord for the whole event (v1 default)
   - `arp-up`: upper voices ascending in 1/8 notes, cycling until the event ends
   - `pulse-8`: the whole upper chord re-struck every 1/8, each 1/8 long

## 7. Examples (unit-test fixtures)

Notation: `Symbol@startBeat+lengthBeats`. 4/4 unless noted.

| # | Input | Expected events | Bars | Errors |
|---|---|---|---|---|
| 1 | `C Am F G` | C@0+4 · Am@4+4 · F@8+4 · G@12+4 | 4 | – |
| 2 | `\| C \| Am F \| G - - C/E \|` | C@0+4 · Am@4+2 · F@6+2 · G@8+3 · C/E@11+1 | 3 | – |
| 3 | `Cmaj7 \| % \| Dm7 G7` | Cmaj7@0+4 · Cmaj7@4+4 · Dm7@8+2 · G7@10+2 | 3 | – |
| 4 | `\| Am _ \| F \|` | Am@0+2 · F@4+4 | 2 | – |
| 5 | `C - - - F` | C@0+16 · F@16+4 | 5 | – |
| 6 | `\| C G Am \|` (3/4) | C@0+1 · G@1+1 · Am@2+1 | 1 | – |
| 7 | `Xyz C` | C@4+4 | 2 | `Unknown chord "Xyz"` at [0,3) |
| 8 | `am7 f c g` | Am7@0+4 · F@4+4 · C@8+4 · G@12+4 | 4 | – |
| 9 | `C // verse` ⏎ `F` | C@0+4 · F@4+4 | 2 | – |
| 10 | `\| C \| \| G \|` | C@0+4 · G@4+4 | 2 | – |
| 11 | `\| C - \| - G \|` | C@0+6 · G@6+2 | 2 | – |
| 12 | `\| % \| C \|` | C@4+4 | 2 | `"%" needs a previous bar` at [2,3) |
| 13 | `I vi IV V` (C major) *(phase 2)* | C · Am · F · G | 4 | – |
| 14 | `i VI VII` (A minor) *(phase 2)* | Am · F · G | 3 | – |
| 15 | `ii7 V7 Imaj7` (B♭ major) *(phase 2)* | Cm7 · F7 · B♭maj7 | 3 | – |
| 16 | `V/V V I` (C major) *(phase 2)* | D · G · C | 3 | – |

Voicing fixture: `C Am F G` with `octave 4`, `bass on`, `block` (worked through rules 2–4):

| Chord | Upper voices | Bass | Why |
|---|---|---|---|
| C | C4 E4 G4 | C3 | average 63.7 is closest to the center 64 (rule 2) |
| Am | C4 E4 A4 | A2 | moves 0+0+2 = 2 |
| F | C4 F4 A4 | F2 | moves 0+1+0 = 1 |
| G | B3 D4 G4 | G2 | ties with D4 G4 B4 at 6; nearer the center wins |

Stream A adds fixtures for 7th chords, slash chords and extended chords, and checks each one by ear.
