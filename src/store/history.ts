// Snapshot undo (D-007): a capped stack of whole sketches, with drag gestures grouped into one step
// and chord-text edits coalesced (docs/ARCHITECTURE.md §7).
import type { Sketch } from '@/model';

export const HISTORY_CAP = 100;
/** Edits with the same coalesce key closer together than this share one undo step. */
export const COALESCE_MS = 1000;

export interface PushOptions {
  /** Pushes with the same key within COALESCE_MS of the previous edit merge into one step, e.g. `chords:<trackId>`. */
  coalesce?: string;
}

export interface History {
  /** Call with the sketch as it was BEFORE a change. Clears redo. */
  push(before: Sketch, options?: PushOptions): void;
  /** Returns the sketch to show, or null when there is nothing to undo. `current` goes onto redo. */
  undo(current: Sketch): Sketch | null;
  redo(current: Sketch): Sketch | null;
  clear(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** Until endGesture, only the first push records a step (a drag is one undo step). */
  beginGesture(): void;
  endGesture(): void;
}

export function createHistory(cap = HISTORY_CAP, now: () => number = Date.now): History {
  let past: Sketch[] = [];
  let future: Sketch[] = [];
  let inGesture = false;
  let gestureRecorded = false;
  let last: { key: string; at: number } | null = null;

  const endGesture = () => {
    inGesture = false;
    gestureRecorded = false;
  };
  const breakGroups = () => {
    endGesture();
    last = null;
  };

  return {
    push(before, options) {
      future = [];
      if (inGesture) {
        if (gestureRecorded) return;
        gestureRecorded = true;
      } else if (options?.coalesce) {
        const t = now();
        const merge =
          last?.key === options.coalesce && t - last.at < COALESCE_MS && past.length > 0;
        last = { key: options.coalesce, at: t };
        if (merge) return;
      } else {
        last = null;
      }
      past.push(before);
      if (past.length > cap) past = past.slice(past.length - cap);
    },
    undo(current) {
      breakGroups();
      const prev = past.pop();
      if (!prev) return null;
      future.push(current);
      return prev;
    },
    redo(current) {
      breakGroups();
      const next = future.pop();
      if (!next) return null;
      past.push(current);
      return next;
    },
    clear() {
      breakGroups();
      past = [];
      future = [];
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    beginGesture() {
      last = null;
      inGesture = true;
      gestureRecorded = false;
    },
    endGesture,
  };
}
