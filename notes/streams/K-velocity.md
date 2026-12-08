# Stream K: Velocity
Branch: ws/k-velocity · Started: 2026-12-08 · Status: merged (2026-12-08; decisions folded into D-049..D-056)

Full scope, ownership and the cross-stream rule: docs/PLAN.md § Phase 3. Tick the boxes below as you go.

## Checklist
- [x] Velocity lane under the notes (drag; selection shifts together; one undo step); toolbar button + <kbd>Alt V</kbd>; default off, remembered
- [x] Pure lane geometry, unit tested
- [x] Ghosts follow chord-track mute and stop tinting every octave without reason; roll Del / <kbd>Ctrl/⌘ D</kbd> call `preventDefault`; stale hint tooltip updated
- [x] Export `getRollGrid()` from `ui/pianoroll/index.ts`
- [x] Tests: geometry, e2e `k-velocity.spec.ts`

## Log
- 2026-12-08: created by the hub.
- 2026-12-08: built from hub `aab5a93`. Pure `velocityLane.ts` (value↔pixel, `clampShift`, `barRect`, `hitBar`) with tests first; `VelocityLane.tsx` is a fixed 72 px strip under the scrolling roll (so it never scrolls vertically), sharing the roll's `view` and width so bars sit under their notes. Ghost range (`inGhostRange`), chord-mute, Esc/Del/Ctrl D `preventDefault`, hint tooltip, `getRollGrid`. Rebased on the hub branch; `pnpm check`, `pnpm test:e2e` (49) and `pnpm build` green.

## Proposed decisions (the hub numbers them at merge)
- **Velocity drag is relative and shifts the whole group, clamped as a group.** Grab a bar anywhere, drag up/down; every selected note (or just the one, if it is not selected) moves by the same number of steps, and the shift is clamped so the loudest/quietest note stops at 127/1 and offsets are kept (like D-039). Committed once on pointerup (D-025). Rejected: absolute "set to the pointer's height" (jumps on grab, flattens chords' dynamics).
- **Stacked bars (chord notes at one start): the bar whose top is nearest the pointer is grabbed.** Rejected: topmost-wins (the quieter bars would be unreachable).
- **Chord-tone ghosts tint only ±12 semitones around the track's home pitch** (C5 melody, C2 bass; `GHOST_REACH`), and hide while the chord track is muted. Rejected: following the voiced octaves (the roll would stop showing useful targets as soon as voicing changes) and all octaves (a solid wall of tint).
- **The velocity lane state is `ideaw.velocityLane` in `localStorage` ('on'/'off'), default off.** Alt V toggles from anywhere but a text box.
- **Esc in the roll calls `preventDefault` only when it cleared a selection,** so an Esc with nothing selected still reaches the global registry.

## Contract change requests
- none

## Handoff / known issues
- What you expose for the hub to wire in `src/app/**`: `getRollGrid(): Tick` from `ui/pianoroll/index.ts` (the roll's current snap step in ticks, read live, not React state). Wire it as `createInput({ getGrid: getRollGrid })`. Nothing else.
- Listening checks owed (no audio in the cloud): (1) drag a few bars on a looping melody: the loud notes should be audibly louder, in time with the drag's result (the engine reads velocity when the part rebuilds, so changes take effect on the next loop pass); (2) drag a selection down to 1: still audible and not clipped, then up to 127: no distortion; (3) velocity of chord-track notes is not editable here (they are generated); bake the chords to a track first if you want that.
- **Outside my owned paths:** only `tests/e2e/k-velocity.spec.ts` (new) and this file. The old `title` hint on the track name is rewritten; no older spec needed changing.
- **Known limits:** velocity drag has no sound while dragging (commit on release); the lane edits the selected track only; bars for notes past the loop are drawn faint. Chord notes stacked at one start overlap in the lane (see the proposed decision above).
- **J↔K rule:** Del/Backspace, Ctrl/⌘ D, Ctrl/⌘ A, Alt tools and arrows already call `preventDefault`; Esc does when it clears a selection.
