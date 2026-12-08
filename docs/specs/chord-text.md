# Spec: chord text (v1)

Owner: stream **A (chords)**; patterns: stream **H (harmony helpers)**.
The examples table at the bottom is the source of unit-test fixtures. If behavior changes, change this spec first.

Goal: write a progression as fast as you would on a napkin. The parser is forgiving: it never throws,
an invalid token becomes a rest with an inline error, and every input maps to exactly one timeline.

## 1. Tokens

Tokens are separated by whitespace (spaces, tabs, newlines).

| Token | Meaning |
|---|---|
| `\|` | Bar line |
| chord symbol | e.g. `C`, `Am7`, `F#m7b5`, `C/E` (§3) |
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
- **Tokenizing:** `|` is always a token of its own, so `|C|Am|` works without spaces.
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

## 4. Letters only, never key-relative (D-019)

- Chords are **absolute letter names**. `C Am F G` means exactly those chords whatever the sketch key is.
- There is **no Roman-numeral or scale-degree input**: `I`, `vi`, `V7/ii` and `bVII` are not chords, so they give `Unknown chord`.
- The sketch key has **no effect** on parsing, spelling or voicing. Changing the key never rewrites or transposes the chord text.
  (The key only drives the piano roll's in-key rows, chord-tone ghosts and scale snap.)
- Spelling follows the text: `C#m` stays `C#m` and `Dbm` stays `Dbm`; the pitch classes are the same.

## 5. Output

```ts
parseProgression(text, { beatsPerBar }) → { events: ChordEvent[]; bars: number; errors: ParseError[] }
ChordEvent = { symbol, root, bass /* PitchClass | null */, pitchClasses, start /* Tick */, duration /* Tick */, src: [from, to) }
ParseError = { message, src: [from, to) }   // src = character range in `text`, used for underlining
```

## 6. Voicing (`voiceProgression`, then `renderChordTrack`)

Deterministic: the same input always gives the same notes.

1. **Upper voices** hold every chord pitch class except the slash bass. If there are more than 4, drop in this
   order: the 5th, then the 11th (in 13 chords), then the root (only if `voicing.bass` is on), until 4 are left.
   *Clarifications (stream A):* the slash bass leaves the upper voices only when `voicing.bass` is on (otherwise nothing
   would sound it). `ChordEvent.pitchClasses` holds the chord tones only (a bass outside the chord, as in `C/D`, is
   not added; it is played by rule 4). The 5th is the pitch class 7 semitones above the root, the 11th is 5 above,
   and "a 13 chord" is any chord containing the 13th (9 above). With the bass off the root stays, so a 13 chord keeps 5 voices.
2. **First chord:** of all close-position inversions, use the one whose average pitch is closest to the center pitch
   `12 × (voicing.octave + 1) + 4` (octave 4 → E4 = 64).
3. **Each next chord:** of all close-position inversions and octave shifts with every upper voice in `[F3=53, C6=84]`,
   use the one that moves the voices the least (sum of |semitone moves|, voices matched in sorted order).
   On a tie, use the one nearest the center pitch. *Clarifications:* the range is stored relative to the center
   (center −11 … center +20), so the octave control moves the whole voicing; when two chords have different voice
   counts, the smaller set is matched to the closest order-preserving subset of the larger; a final tie goes to the lower average pitch.
4. **Bass** (if `voicing.bass` is on): the slash bass or the root, in the one-octave window `[E2=40, D#3=51]`.
5. **Velocity**: 85 for upper voices, 95 for the bass. **Duration**: the full event duration (the engine handles retriggering).
6. **Patterns** (phase 2, stream H). The bass always plays the full event:
   - `block`: one chord for the whole event (v1 default)
   - `arp-up`: upper voices ascending in 1/8 notes, cycling until the event ends
   - `pulse-8`: the whole upper chord re-struck every 1/8, each 1/8 long

   *Clarifications (stream H):* the last 1/8 is cut at the event end; `arp-up` plays the upper voices sorted
   ascending and cycles through them (one voice per 1/8); voicing (which pitches) is the same as `block`.
7. **Auto-bass** (`generateBass(progression, style)`): notes for a note track, the root (slash bass if any) in the window
   [E2, D#3], velocity 95, one pass over the progression (the caller loop-fills with `loopNotes`).
   `root-whole`: one note per chord event, the full event. `root-8ths`: the root every 1/8. `root-fifth`: root and the
   fifth above it (+7) alternating every beat, starting on the root. Notes are cut at the event end; rests leave gaps.
8. **Suggestions** (`suggestNext(prevEvent, key)`): a `?` slot (a rest that is not an error) offers 3 diatonic triads
   chosen by the previous chord's scale degree (its root only); at the start or for a root outside the scale: I, vi, IV
   (i, VI, iv in minor). The table is in `src/theory/suggest.ts` and pinned by tests.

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
| 13 | `I C` (D-019: no numerals) | C@4+4 | 2 | `Unknown chord "I"` at [0,1) |

Voicing fixture: `C Am F G` with `octave 4`, `bass on`, `block` (worked through rules 2–4):

| Chord | Upper voices | Bass | Why |
|---|---|---|---|
| C | C4 E4 G4 | C3 | average 63.7 is closest to the center 64 (rule 2) |
| Am | C4 E4 A4 | A2 | moves 0+0+2 = 2 |
| F | C4 F4 A4 | F2 | moves 0+1+0 = 1 |
| G | B3 D4 G4 | G2 | ties with D4 G4 B4 at 6; nearer the center wins |

Further fixtures (all in `src/theory/voicing.test.ts`; notes bass first, then upper voices low to high):

| Input | Notes |
|---|---|
| `Dm7 G7 Cmaj7` | D3 C4 D4 F4 A4 · G2 B3 D4 F4 G4 · C3 B3 C4 E4 G4 |
| `C/E` | E2 C4 G4 (the E moved to the bass) |
| `C/D` | D3 C4 E4 G4 |
| `C9` | C3 C4 D4 E4 A#4 (5th dropped) |
| `C13` | C3 A#3 D4 E4 A4 (5th, then root dropped) |
| `C G7` | C3 C4 E4 G4 · G2 B3 D4 F4 G4 (3 → 4 voices) |

These were worked out by hand from the rules above; each still needs a listening check (docs/PLAN.md).

## 8. Idea generator (`generateIdea`, stream L)

A dice for sketching: one call gives a diatonic progression as chord text plus a short melody over it. Pure and seeded, so the
same `{ key, lengthBars, beatsPerBar, seed }` always gives the same idea. The key picks the chords here (D-019 still holds for parsing:
the output is plain letter-name chord text). It is a starting point to edit, not a composer.

```ts
generateIdea({ key, lengthBars, beatsPerBar, seed }) → { chordText: string; notes: Omit<Note, 'id'>[]; progression: string /* row id */ }
generateMotif({ key, chordText, lengthBars, beatsPerBar, seed }) → Omit<Note, 'id'>[]   // melody only, over given chord text
```

**RNG.** mulberry32 on `seed >>> 0`. `generateIdea` draws the progression row, then a motif seed, from its RNG, and calls `generateMotif`
with that seed (so rerolling only the melody is `generateMotif` with a new seed). `generateMotif` draws cell A, a coin for "B = A", cell B, then one contour step per cell note, in that order.

### 8.1 Progressions

One chord per bar, four bars, written in bar mode (`| C | G | Am | F |`). Degrees are scale degrees (1 = tonic) and
use the key's diatonic chord quality (`diatonicTriads`); "7ths" rows add the diatonic seventh (`maj7`, `m7`, `7`).
The row is chosen uniformly by the RNG among the rows of the key's mode. Expected text in C major and A minor:

| Row id | Mode | Degrees | 7ths | C major / A minor |
|---|---|---|---|---|
| `pop` | major | I V vi IV | no | `\| C \| G \| Am \| F \|` |
| `fifties` | major | I vi IV V | no | `\| C \| Am \| F \| G \|` |
| `axis` | major | vi IV I V | no | `\| Am \| F \| C \| G \|` |
| `lift` | major | I IV vi V | no | `\| C \| F \| Am \| G \|` |
| `climb` | major | I iii IV V | no | `\| C \| Em \| F \| G \|` |
| `two-five` | major | ii V I vi | yes | `\| Dm7 \| G7 \| Cmaj7 \| Am7 \|` |
| `turnaround` | major | I vi ii V | no | `\| C \| Am \| Dm \| G \|` |
| `plagal` | major | IV I V vi | no | `\| F \| C \| G \| Am \|` |
| `andalus` | minor | i VII VI VII | no | `\| Am \| G \| F \| G \|` |
| `epic` | minor | i VI III VII | no | `\| Am \| F \| C \| G \|` |
| `dark` | minor | i iv VII III | no | `\| Am \| Dm \| G \| C \|` |
| `rise` | minor | i III VII VI | no | `\| Am \| C \| G \| F \|` |
| `drift` | minor | i VI iv v | no | `\| Am \| F \| Dm \| Em \|` |
| `slow` | minor | i iv VI VII | no | `\| Am \| Dm \| F \| G \|` |
| `minor-7ths` | minor | i iv VII III | yes | `\| Am7 \| Dm7 \| G7 \| Cmaj7 \|` |

**Fitting the loop** (`lengthBars` = L; the four chords are c1…c4):
- L ≥ 4: the four bars above, one chord each. The lane's loop fill repeats them (text stays short even at 32 bars).
- L = 3: `| c1 | c2 | c3 c4 |`. L = 2: `| c1 c2 | c3 c4 |`. L = 1: `| c1 c2 |` (the first half of the progression).
- Other keys are transpositions: the same degrees in the key's own scale, names from `pitchClassName` (sharps only).

### 8.2 Melody ("motif")

One bar rhythm per bar, drawn from the cell tables below; the melody covers the whole loop (`lengthBars`).
A **phrase** is two bars: cell A, then cell B (B is A again with probability ½, else another cell). Bar *i* uses phrase bar `i mod 2`.
Cells are lists of `[startEighth, lengthEighths]`; every cell starts on the downbeat, and a bar's notes end by the bar line.

| Id | 4/4 (8 eighths) | Id | 3/4 (6 eighths) |
|---|---|---|---|
| `c1` | [0,3] [3,1] [4,2] [6,2] | `w1` | [0,3] [3,1] [4,2] |
| `c2` | [0,2] [2,1] [3,1] [4,4] | `w2` | [0,2] [2,2] [4,2] |
| `c3` | [0,1] [1,1] [2,2] [4,2] [6,2] | `w3` | [0,1] [1,1] [2,2] [4,2] |
| `c4` | [0,4] [4,2] [6,2] | `w4` | [0,4] [4,2] |
| `c5` | [0,2] [2,2] [4,1] [5,1] [6,2] | `w5` | [0,3] [3,3] |
| `c6` | [0,3] [3,3] [6,2] | `w6` | [0,2] [2,2] (rest to the bar line) |
| `c7` | [0,2] [2,2] [4,2] (rest to the bar line) | | |

**Pitch rules** (tested):
1. **Range:** every pitch in `[60, 84]` (C4–C6), centered near C5 (72).
2. **In key:** every note is in the key's scale (chord tones of diatonic chords are, so this never conflicts).
3. **Strong beats are chord tones:** a note that starts on the downbeat of a bar, or (4/4) on beat 3, is a pitch class of the chord sounding
   at that tick (chords from `parseProgression` of the idea's own text, repeated over the loop). The first note of the melody is the chord tone nearest 72.
4. **Elsewhere mostly stepwise:** each non-strong note moves from the previous note by a *contour step* in scale steps, drawn per
   phrase position (so bars repeat their shape): −2 · −1 · −1 · 0 · +1 · +1 · +2 (equal chance among these seven entries).
   A strong-beat note takes the chord tone nearest to `previous + 2 × step` semitones (so the line still follows the contour).
   Moves are clamped to the range; ties go to the lower pitch.
5. **Ends on a chord tone:** the last note of the loop is a chord tone of the chord sounding there (nearest the previous note).
6. **Rhythm:** a note lasts to the next onset of its cell (or the cell's stated length); notes never overlap and never cross the loop end.
   Velocity 100 on a downbeat, 90 elsewhere.
7. Melody over text that has no chord at a tick (rest, or an error) falls back to the key's tonic triad there.

Fixtures (each is a test in `src/theory/idea.test.ts`): every row above yields its table text; every seed gives a parse with no errors and
`bars ≤ max(L, 4)`; rules 1–6 hold for major and minor, 3/4 and 4/4, `lengthBars` 1–32 over many seeds; the same seed gives the same idea;
a pinned idea for `{ key: C major, lengthBars: 4, beatsPerBar: 4, seed: 1 }`.
