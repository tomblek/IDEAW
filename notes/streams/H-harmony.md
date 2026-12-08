# Stream H: Harmony helpers
Branch: ws/h-harmony · Started: 2026-12-08 · Status: merged (2026-12-08; decisions folded into D-032..D-034)

## Checklist
- [x] Chord rhythm patterns `arp-up` and `pulse-8` (spec §6.6) plus a pattern selector in the chord lane.
- [x] Auto-bass: `generateBass(progression, style)` (root-whole, root-8ths, root-fifth) and a "Fill bass" action (one undo step).
- [x] Chord suggestions: a `?` slot shows 3 common next chords in the key.
- [x] Tests: fixtures first for each feature (`patterns`, `bass`, `suggest`, `parser` placeholders, `bassFill`, e2e `harmony.spec.ts`).

## Log
- 2026-12-08: all three features done. `pnpm check` and `pnpm test:e2e` green on top of origin/main (35b6a48).

## Proposed decisions (the hub numbers them at merge)
- `?` is a placeholder slot: parses as a rest with no error; the lane shows 3 suggestions for the `?` under the caret (else the first) and a click replaces it. Why: text stays the one stored form (D-006), no new syntax beyond one token. Rejected: a popup that opens on typing `?` only (breaks with paste/undo).
- Suggestions use the previous chord's root degree in the key (rule table, spec §6.8); the key never affects parsing or voicing (D-019 holds). Rejected: Roman numerals (D-019), n-gram or learned models.
- "Fill bass" replaces the target track's notes (undoable as one step via a gesture). Target: selected bass-instrument track, else first bass track, else selected/first note track. Why: the default selection is Melody, and the default sketch has a Bass track. Rejected: appending (duplicate notes on a second press).
- `root-fifth` alternates root and +7 each beat; bass is one pass tiled by `loopNotes` (shared with `renderChordTrack`).

## Contract change requests
- none (no store, model or dep changes; `ChordText` got an `onCaret` prop, `theory` exports `generateBass`, `loopNotes`, `suggestNext`, `diatonicTriads`, `placeholders`, `BASS_STYLES`, `BassStyle`).

## Handoff / known issues
- Spec §6.6–6.8 extended (patterns clarified, auto-bass, suggestions).
- With "Fill bass" used, the chord track's own bass toggle still doubles the bass; turn it off by hand (not automated).
- Pattern, bass style and the `?` flow are untested by ear; listening check: arp-up and pulse-8 on `C Am F G`, and root-fifth against the bass preset.
- Picker open/closed state and Shift+C (stream A's proposal) are unchanged.
- Suggestion lists are deliberately tiny; extend the tables in `src/theory/suggest.ts` with a test row each.
