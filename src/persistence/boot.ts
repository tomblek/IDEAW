// Startup: decide which sketch to open, then keep it saved. Called once by the composition root, before first render.
import { createDefaultSketch, type Sketch } from '@/model';
import { type Autosave, createAutosave, type SketchStore } from './autosave';
import { clearLegacySketch, readLegacySketch } from './legacy';
import { clearPending, readPending } from './pending';
import { createSketchbookService, type SketchbookService } from './service';
import { sketchbook } from './sketchbook';

/** Unsaved tab-close copy → last-opened sketch → the M0 localStorage sketch (imported once) → the newest one → a fresh default. */
export async function loadInitialSketch(
  book: typeof sketchbook = sketchbook,
  shared?: Sketch,
): Promise<Sketch> {
  // A share link (Phase 3) opens its own copy, ahead of everything stored.
  if (shared) return shared;
  try {
    // A sketch saved synchronously while the tab was closing beats a slower IndexedDB write that never finished.
    const pending = readPending();
    if (pending) {
      const stored = await book.load(pending.id);
      if (!stored || pending.updatedAt >= stored.updatedAt) {
        await book.save(pending);
        await book.setLastOpened(pending.id);
        clearPending();
        return pending;
      }
      clearPending();
    }
    const lastId = await book.lastOpenedId();
    const last = lastId ? await book.load(lastId) : null;
    if (last) return last;

    const legacy = readLegacySketch();
    if (legacy) {
      await book.save(legacy);
      clearLegacySketch();
      return legacy;
    }
    const [newest] = await book.list();
    const loaded = newest ? await book.load(newest.id) : null;
    if (loaded) return loaded;
  } catch {
    // IndexedDB unavailable (private window, blocked): start fresh and keep working in memory.
  }
  return createDefaultSketch();
}

/** Open the right sketch, save it, and start autosave. Resolves with the sketch and the autosave handle. */
export async function bootSketchbook(
  store: Pick<SketchStore, 'subscribe'> & {
    getState(): { sketch: Sketch; actions: { loadSketch(s: Sketch): void } };
  },
  shared?: Sketch,
): Promise<{ autosave: Autosave; service: SketchbookService }> {
  const sketch = await loadInitialSketch(sketchbook, shared);
  store.getState().actions.loadSketch(sketch);
  const autosave = createAutosave(store);
  try {
    await sketchbook.save(sketch);
    await sketchbook.setLastOpened(sketch.id);
  } catch {
    // See above.
  }
  return { autosave, service: createSketchbookService(autosave) };
}
