# Stream L: Ideas
Branch: ws/l-ideas · Started: 2026-12-08 · Status: in progress

Full scope, ownership and the cross-stream rule: docs/PLAN.md § Phase 3. Tick the boxes below as you go.

## Checklist
- [ ] Spec first: progression table and motif rules in `docs/specs/chord-text.md`
- [ ] Pure `generateIdea({ key, lengthBars, beatsPerBar, seed })` in `theory`, with fixtures
- [ ] `Idea` button + a free shortcut in the chord lane; chords and melody notes replaced in one undo step
- [ ] Chord picker closed by default; <kbd>Shift C</kbd> toggles it (D-048)
- [ ] Native <kbd>Ctrl/⌘ Z</kbd> in the chord textarea goes through the store's undo/redo
- [ ] Tests: parse clean, in key, in range, no overlaps, chord tones on downbeats, seed determinism; e2e `l-ideas.spec.ts`

## Log
- 2026-12-08: created by the hub.

## Proposed decisions (the hub numbers them at merge)
- none yet

## Contract change requests
- none

## Handoff / known issues
- What you expose for the hub to wire in `src/app/**`: (fill in)
- Listening checks owed: (fill in)
