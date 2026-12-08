# Stream L: Ideas
Branch: ws/l-ideas · Started: 2026-12-08 · Status: merged (2026-12-08; decisions folded into D-049..D-056)

Full scope, ownership and the cross-stream rule: docs/PLAN.md § Phase 3. Tick the boxes below as you go.

## Checklist
- [x] Spec first: progression table and motif rules in `docs/specs/chord-text.md` (§8)
- [x] Pure `generateIdea({ key, lengthBars, beatsPerBar, seed })` in `theory`, with fixtures (plus `generateMotif`)
- [x] `Idea` button + a free shortcut (<kbd>Shift I</kbd>) in the chord lane; chords and melody notes replaced in one undo step (`beginGesture`/`endGesture`)
- [x] Chord picker closed by default; <kbd>Shift C</kbd> toggles it (D-048)
- [x] Native <kbd>Ctrl/⌘ Z</kbd> in the chord textarea goes through the store's undo/redo
- [x] Tests: parse clean, in key, in range, no overlaps, chord tones on strong beats, seed determinism, 3/4 and 4/4, 1–32 bars, major/minor; e2e `l-ideas.spec.ts`

## Log
- 2026-12-08: created by the hub.
- 2026-12-08: spec §8 written first (15 progression rows, 7 + 6 rhythm cells, pitch rules). `theory/idea.ts` + `idea.test.ts` (31 tests, one pinned idea). UI: `Idea` button, `Shift I`, `Shift+click` rerolls only the melody, picker closed by default with `Shift C`, textarea undo/redo. `pnpm check`, `pnpm test:e2e` (48) and `pnpm build` green on `claude/amazing-feynman-wjigg5` (413216e).

## Proposed decisions (the hub numbers them at merge)
- **<kbd>Shift I</kbd> rolls an idea; <kbd>Shift</kbd>+click on `Idea` keeps the chords and rerolls only the melody.** Free in the PRODUCT.md table and in keys mode (keys mode takes plain letters only); sits next to <kbd>Shift C</kbd>. Rejected: `Alt I` (the roll's "invert"), a bare letter (keys mode).
- **Idea target track:** the selected note track, else the first non-bass note track, else the first note track; the lane then selects it so the roll shows the notes. Rejected: always the first track (surprising when you chose another).
- **The generator never starts playback;** a press while playing just changes what plays. Rejected: auto-play (surprising, and the audio may be locked).
- **Chord text is one chord per bar over four bars** (spec §8.1: 15 diatonic rows; L = 1–3 bars spread the four chords inside the bars; L ≥ 4 relies on the lane's loop fill). Keys are transpositions in sharp spellings.
- **Melody:** two-bar phrase of rhythm cells, strong beats (downbeat, and beat 3 in 4/4) are chord tones, elsewhere stepwise by a per-phrase contour, range C4–C6, ends on a chord tone (spec §8.2).
- **Textarea undo:** `Ctrl/⌘ Z`, `Shift Ctrl/⌘ Z` and `Ctrl/⌘ Y` are intercepted on `keydown` (plus `beforeinput` historyUndo/historyRedo for the context menu) and call the store's `undo`/`redo`. `keydown` is needed because Chrome sends no `historyRedo` once the native undo stack is bypassed.

## Contract change requests
- none (no model, store, engine-interface or dependency change; `theory` now also exports `generateIdea`, `generateMotif` and the types `Idea`, `IdeaInput`, `MotifInput`)

## Handoff / known issues
- What you expose for the hub to wire in `src/app/**`: nothing to wire. Everything lives in `ChordLane` (`Idea` button, shortcuts through `useShortcut`). Update PRODUCT.md: shortcut table gets <kbd>Shift I</kbd> (roll an idea) and <kbd>Shift C</kbd> (chord picker); the chord picker "starts closed" in the Layout section; the "Helpers" list gets the idea generator.
- Spec §8 added (progression table with expected C major / A minor text, rhythm cells, pitch rules).
- Older e2e edit: `tests/e2e/chords.spec.ts` now opens the picker first in three tests (it starts closed).
- **J/K interplay:** `Shift I` and `Shift C` go through `ui/common`'s registry. After J's `defaultPrevented` rule the registry still runs these (no other handler claims them).
- Dead code: none. `bassFill.ts` is untouched; `Idea` writes to a note track other than the bass by default, so Fill bass and Idea don't fight.
- **Listening checks owed** (no audio in the cloud): do rolled ideas sound musical? Roll 10 or so in major and minor, at 3/4 too: is the melody singable, do the strong-beat chord tones sit well, are the `two-five` and `minor-7ths` rows too jazzy for the pluck preset? Tune the tables in `src/theory/idea.ts` (a test row each) if some rhythm cell or contour step feels stiff.
