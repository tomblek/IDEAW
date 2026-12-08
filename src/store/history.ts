// M0 version: a plain snapshot stack with a cap (D-007). Stream D owns this file and adds
// gesture grouping (beginGesture/endGesture) and chord-text coalescing (1 s, same track).
import type { Sketch } from '@/model';

export const HISTORY_CAP = 100;

export interface History {
  /** Call with the sketch as it was BEFORE a change. Clears redo. */
  push(before: Sketch): void;
  /** Returns the sketch to show, or null when there is nothing to undo. `current` goes onto redo. */
  undo(current: Sketch): Sketch | null;
  redo(current: Sketch): Sketch | null;
  clear(): void;
  canUndo(): boolean;
  canRedo(): boolean;
}

export function createHistory(cap = HISTORY_CAP): History {
  let past: Sketch[] = [];
  let future: Sketch[] = [];
  return {
    push(before) {
      past.push(before);
      if (past.length > cap) past = past.slice(past.length - cap);
      future = [];
    },
    undo(current) {
      const prev = past.pop();
      if (!prev) return null;
      future.push(current);
      return prev;
    },
    redo(current) {
      const next = future.pop();
      if (!next) return null;
      past.push(current);
      return next;
    },
    clear() {
      past = [];
      future = [];
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}
