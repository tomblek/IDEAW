// Piano-roll-local UI state (docs/ARCHITECTURE.md §4.4): not part of the document, never in undo.
import { useSyncExternalStore } from 'react';
import { GRID, type GridId, type Id, type Tick } from '@/model';

export interface RollState {
  selection: Id[];
  /** Bars [from, to) picked on the bar strip, for "Chords from melody". Picking bars clears the note selection. */
  bars: readonly [number, number] | null;
  snap: GridId;
  /** Length of the last note drawn or resized; null until then, so new notes default to the snap step. */
  lastLength: Tick | null;
  /** Vertical scroll per track, so switching tracks and back keeps your place. */
  scrollTop: Record<Id, number>;
  /** New and moved notes snap to the nearest pitch in the sketch's key. */
  scaleSnap: boolean;
  /** Click-drag on empty space paints notes (one per snap step) instead of rubber-banding. */
  draw: boolean;
  /** Tint the rows that are chord tones under each chord. */
  ghosts: boolean;
  select(ids: Id[]): void;
  toggle(id: Id): void;
  setBars(bars: readonly [number, number] | null): void;
  setSnap(snap: GridId): void;
  setLastLength(t: Tick | null): void;
  setScrollTop(trackId: Id, y: number): void;
  setScaleSnap(on: boolean): void;
  setDraw(on: boolean): void;
  setGhosts(on: boolean): void;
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
  bars: null,
  snap: 'e',
  lastLength: null,
  scrollTop: {},
  scaleSnap: false,
  draw: false,
  ghosts: true,
  // A note selection and a bar range are two ways to say "these bars": the newer one wins.
  select: (ids) => update((s) => ({ selection: ids, bars: ids.length > 0 ? null : s.bars })),
  setBars: (bars) => update((s) => ({ bars, selection: bars ? [] : s.selection })),
  toggle: (id) =>
    update((s) => ({
      selection: s.selection.includes(id)
        ? s.selection.filter((x) => x !== id)
        : [...s.selection, id],
    })),
  setSnap: (snap) => update({ snap }),
  setLastLength: (lastLength) => update({ lastLength }),
  setScrollTop: (trackId, y) => update((s) => ({ scrollTop: { ...s.scrollTop, [trackId]: y } })),
  setScaleSnap: (scaleSnap) => update({ scaleSnap }),
  setDraw: (draw) => update({ draw }),
  setGhosts: (ghosts) => update({ ghosts }),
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
