// A synchronous safety net: when the tab is hidden or closing, an IndexedDB write may not finish before the page goes,
// but a localStorage write does. The next boot recovers the sketch from here if it is newer than the stored one.
import { migrate, type Sketch } from '@/model';

export const PENDING_KEY = 'ideaw:pending-sketch';

export function writePending(sketch: Sketch, storage: Pick<Storage, 'setItem'> = localStorage) {
  try {
    storage.setItem(PENDING_KEY, JSON.stringify(sketch));
  } catch {
    // Full or blocked: the IndexedDB write is still under way.
  }
}

export function readPending(storage: Pick<Storage, 'getItem'> = localStorage): Sketch | null {
  try {
    const raw = storage.getItem(PENDING_KEY);
    return raw === null ? null : migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearPending(storage: Pick<Storage, 'removeItem'> = localStorage) {
  try {
    storage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to do.
  }
}
