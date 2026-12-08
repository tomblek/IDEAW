# Stream K: Velocity
Branch: ws/k-velocity · Started: 2026-12-08 · Status: not started

Full scope, ownership and the cross-stream rule: docs/PLAN.md § Phase 3. Tick the boxes below as you go.

## Checklist
- [ ] Velocity lane under the notes (drag; selection shifts together; one undo step); toolbar button + <kbd>Alt V</kbd>; default off, remembered
- [ ] Pure lane geometry, unit tested
- [ ] Ghosts follow chord-track mute and stop tinting every octave without reason; roll Del / <kbd>Ctrl/⌘ D</kbd> call `preventDefault`; stale hint tooltip updated
- [ ] Export `getRollGrid()` from `ui/pianoroll/index.ts`
- [ ] Tests: geometry, e2e `k-velocity.spec.ts`

## Log
- 2026-12-08: created by the hub.

## Proposed decisions (the hub numbers them at merge)
- none yet

## Contract change requests
- none

## Handoff / known issues
- What you expose for the hub to wire in `src/app/**`: (fill in)
- Listening checks owed: (fill in)
