# Stream J: Quick capture
Branch: ws/j-quick · Started: 2026-12-08 · Status: not started

Full scope, ownership and the cross-stream rule: docs/PLAN.md § Phase 3. Tick the boxes below as you go.

## Checklist
- [ ] Tap tempo: `Tap` button + <kbd>T</kbd>; pure `tapTempo`; one undo step per tap session
- [ ] Quick switcher: <kbd>Ctrl/⌘ K</kbd> overlay in `ui/sketchbook`
- [ ] Metronome state in `ui/common` (remembered); `input` takes `getMetronome` instead of `metronomeAfterCountIn`
- [ ] Shortcut registry ignores `defaultPrevented` events
- [ ] New sketches get distinct names (suffix)
- [ ] Export menu: the "WAV file" label no longer wraps
- [ ] Tests: `tapTempo`, switcher filter/order, input `getMetronome`, e2e `j-quick.spec.ts`

## Log
- 2026-12-08: created by the hub.

## Proposed decisions (the hub numbers them at merge)
- none yet

## Contract change requests
- none

## Handoff / known issues
- What you expose for the hub to wire in `src/app/**`: (fill in)
- Listening checks owed: (fill in)
