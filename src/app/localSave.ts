// TEMPORARY persistence until stream E lands IndexedDB + autosave (docs/ARCHITECTURE.md §4.5).
// The current sketch lives in localStorage so test ideas survive a reload. Stream E imports it once, then this goes away.
import { migrate, type Sketch } from '@/model';
import type { useApp } from '@/store';

export const LOCAL_KEY = 'ideaw:current-sketch';
const DEBOUNCE_MS = 300;

/** The saved sketch, or null when there is none or it is unreadable (never throws). */
export function loadLocalSketch(storage: Storage = localStorage): Sketch | null {
  try {
    const raw = storage.getItem(LOCAL_KEY);
    return raw === null ? null : migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Save on change (debounced) and when the tab is hidden or closed. Returns a stop function. */
export function startLocalSave(store: typeof useApp, storage: Storage = localStorage): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    clearTimeout(timer);
    timer = undefined;
    try {
      storage.setItem(LOCAL_KEY, JSON.stringify(store.getState().sketch));
    } catch {
      // Storage full or blocked: keep working; the idea is still in memory.
    }
  };
  const unsubscribe = store.subscribe(
    (s) => s.sketch,
    () => {
      clearTimeout(timer);
      timer = setTimeout(save, DEBOUNCE_MS);
    },
  );
  const flush = () => timer !== undefined && save();
  const onHide = () => document.visibilityState === 'hidden' && flush();
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);
  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', flush);
    flush();
  };
}
