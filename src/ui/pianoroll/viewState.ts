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
  /** New and moved notes snap to the nearest pitch in the sketch's key. */
  scaleSnap: boolean;
  /** Click-drag on empty space paints notes (one per snap step) instead of rubber-banding. */
  draw: boolean;
  /** Tint the rows that are chord tones under each chord. */
  ghosts: boolean;
  /** Show the velocity lane under the notes (off by default, remembered). */
  velocity: boolean;
  select(ids: Id[]): void;
  toggle(id: Id): void;
  setSnap(snap: GridId): void;
  setLastLength(t: Tick | null): void;
  setScrollTop(trackId: Id, y: number): void;
  setScaleSnap(on: boolean): void;
  setDraw(on: boolean): void;
  setGhosts(on: boolean): void;
  setVelocity(on: boolean): void;
}

const VELOCITY_KEY = 'ideaw.velocityLane';
const readVelocity = (): boolean => {
  try {
    return localStorage.getItem(VELOCITY_KEY) === 'on';
  } catch {
    return false;
  }
};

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
  scaleSnap: false,
  draw: false,
  ghosts: true,
  velocity: readVelocity(),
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
  setScaleSnap: (scaleSnap) => update({ scaleSnap }),
  setDraw: (draw) => update({ draw }),
  setGhosts: (ghosts) => update({ ghosts }),
  setVelocity: (velocity) => {
    try {
      localStorage.setItem(VELOCITY_KEY, velocity ? 'on' : 'off');
    } catch {
      /* private mode: the toggle still works for this session */
    }
    update({ velocity });
  },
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

/** The roll's current snap step in ticks, for recording quantize (wired by `app/`). */
export const getRollGrid = (): Tick => snapTicks(state.snap);
