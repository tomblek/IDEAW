# Stream D: Shell (layout, transport, tracks, undo)
Branch: ws/d-shell · Started: 2026-12-08 · Status: in progress

## Checklist
- [ ] Visual direction first: theme tokens and the look of one track row and the transport (the `frontend-design` skill is not installed in this container, so the direction was set by hand; see Log).
- [ ] `AppLayout` per the PRODUCT.md screen layout.
- [ ] `TransportBar`: play/stop (unlock on first click), BPM (number + drag), meter, loop length, key, metronome, sketch name (inline rename).
- [ ] `TrackList`: select, rename, instrument, volume, M/S, add track, remove.
- [ ] Shortcut registry (one keydown listener, ignored in text inputs except Esc) with the PRODUCT.md table wired for existing actions.
- [ ] `store/history.ts`: gesture grouping, `setChordText` coalescing (1 s, same track), cap 100, `canUndo`/`canRedo`, fully unit-tested.
- [ ] Shared primitives in `ui/common`: Button, Toggle, Slider, Select, NumberDrag, icons.

## Log
- 2026-12-08: started; read the docs.

## Proposed decisions (the hub numbers them at merge)
- none yet

## Contract change requests
- none yet

## Handoff / known issues
- none yet
