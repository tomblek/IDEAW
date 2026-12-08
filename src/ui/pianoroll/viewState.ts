// Piano-roll-local UI state (docs/ARCHITECTURE.md §4.4): not part of the document, never in undo.
import { useSyncExternalStore } from 'react';
import { GRID, type GridId, type Id, type Tick } from '@/model';

export interface RollState {
  selection: Id[];
  snap: GridId;
  /** Length of the last note drawn or resized; null until then, so new notes default to the snap step. */
  lastLength: Tick | null;
  /** Vertical scroll per track, so switching tracks and back keeps your place. */
  scrollTop: Record<Id, number>;
  select(ids: Id[]): void;
  toggle(id: Id): void;
  setSnap(snap: GridId): void;
  setLastLength(t: Tick): void;
  setScrollTop(trackId: Id, y: number): void;
}

// A tiny external store: `zustand` is reserved for `store/` (tests/architecture.test.ts).
const listeners = new Set<() => void>();
let state: RollState;
const update = (patch: Partial<RollState> | ((s: RollState) => Partial<RollState>)) => {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  for (const l of listeners) l();
};
state = {
  selection: [],
  snap: 'e',
  lastLength: null,
  scrollTop: {},
  select: (ids) => update({ selection: ids }),
  toggle: (id) =>
    update((s) => ({
      selection: s.selection.includes(id)
        ? s.selection.filter((x) => x !== id)
        : [...s.selection, id],
    })),
  setSnap: (snap) => update({ snap }),
  setLastLength: (lastLength) => update({ lastLength }),
  setScrollTop: (trackId, y) => update((s) => ({ scrollTop: { ...s.scrollTop, [trackId]: y } })),
};

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Hook for components; `useRoll.getState()` for event handlers. */
export const useRoll = Object.assign(
  (): RollState => useSyncExternalStore(subscribe, () => state),
  { getState: (): RollState => state },
);

/** Snap grid in ticks. */
export const snapTicks = (snap: GridId): Tick => GRID[snap];

export const SNAP_OPTIONS: ReadonlyArray<{ id: GridId; label: string }> = [
  { id: 'q', label: '1/4' },
  { id: 'e', label: '1/8' },
  { id: 's', label: '1/16' },
  { id: 'et', label: '1/8T' },
];
