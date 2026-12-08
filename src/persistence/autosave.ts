// Autosave: every sketch change is written after a short pause, and at once when the tab is hidden or closed
// (principle 5: never lose an idea).
import type { Sketch } from '@/model';
import { clearPending, writePending } from './pending';
import { sketchbook } from './sketchbook';

/** The slice of the app store autosave needs (`typeof useApp` satisfies it; persistence never imports `store`). */
export interface SketchStore {
  getState(): { sketch: Sketch };
  subscribe(
    selector: (s: { sketch: Sketch }) => Sketch,
    listener: (sketch: Sketch) => void,
  ): () => void;
}

export interface Autosave {
  /** Write any pending change now. Resolves when it is stored. */
  flush(): Promise<void>;
  stop(): void;
}

export const AUTOSAVE_DEBOUNCE_MS = 500;

export function createAutosave(
  store: SketchStore,
  book: Pick<typeof sketchbook, 'save' | 'setLastOpened'> = sketchbook,
  debounceMs = AUTOSAVE_DEBOUNCE_MS,
): Autosave {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending = false;
  let chain: Promise<void> = Promise.resolve();

  const write = (leaving = false): Promise<void> => {
    clearTimeout(timer);
    timer = undefined;
    if (!pending) return chain;
    pending = false;
    const sketch = store.getState().sketch;
    // IndexedDB can lose a race with a closing tab; localStorage cannot (see pending.ts).
    if (leaving) writePending(sketch);
    // Writes are chained so an older sketch can never land after a newer one.
    chain = chain
      .then(() => book.save(sketch))
      .then(() => book.setLastOpened(sketch.id))
      .then(() => {
        if (!pending) clearPending();
      })
      .catch(() => {
        // Storage blocked or full: keep working; the idea is still in memory. The next change retries.
      });
    return chain;
  };

  const unsubscribe = store.subscribe(
    (s) => s.sketch,
    () => {
      pending = true;
      clearTimeout(timer);
      timer = setTimeout(() => void write(), debounceMs);
    },
  );
  const onHide = () => {
    if (document.visibilityState === 'hidden') void write(true);
  };
  const onPageHide = () => void write(true);
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onPageHide);

  return {
    flush: write,
    stop() {
      unsubscribe();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      void write();
    },
  };
}

/** Contract §4.5: returns the stop function. */
export function startAutosave(store: SketchStore): () => void {
  return createAutosave(store).stop;
}
