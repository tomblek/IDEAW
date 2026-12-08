// The sketchbook: every sketch in IndexedDB (docs/ARCHITECTURE.md §4.5). One object store, prefixed keys.
import { createStore, del, delMany, entries, get, set, type UseStore } from 'idb-keyval';
import { type Id, type Key, migrate, type Sketch } from '@/model';

export interface SketchMeta {
  id: Id;
  name: string;
  updatedAt: number;
  bpm: number;
  key: Key;
}

const SKETCH = 'sketch:';
const LAST = 'meta:lastOpened';

let defaultStore: UseStore | undefined;
/** Created on first use, so importing this module never touches IndexedDB (Node tests, SSR). */
const db = () => {
  defaultStore ??= createStore('ideaw', 'sketchbook');
  return defaultStore;
};

const metaOf = (s: Sketch): SketchMeta => ({
  id: s.id,
  name: s.name,
  updatedAt: s.updatedAt,
  bpm: s.bpm,
  key: s.key,
});

export const sketchbook = {
  /** Newest edit first. Unreadable records are skipped, never thrown on. */
  async list(): Promise<SketchMeta[]> {
    const all = await entries(db());
    const metas: SketchMeta[] = [];
    for (const [k, v] of all) {
      if (typeof k !== 'string' || !k.startsWith(SKETCH)) continue;
      try {
        metas.push(metaOf(migrate(v)));
      } catch {
        // A damaged record must not hide the rest of the sketchbook.
      }
    }
    return metas.sort((a, b) => b.updatedAt - a.updatedAt);
  },

  /** Runs `migrate()`. Null when missing or unreadable. */
  async load(id: Id): Promise<Sketch | null> {
    const raw = await get(SKETCH + id, db());
    if (raw === undefined) return null;
    try {
      return migrate(raw);
    } catch {
      return null;
    }
  },

  async save(sketch: Sketch): Promise<void> {
    await set(SKETCH + sketch.id, sketch, db());
  },

  async remove(id: Id): Promise<void> {
    await delMany([SKETCH + id], db());
    if ((await get(LAST, db())) === id) await del(LAST, db());
  },

  async lastOpenedId(): Promise<Id | null> {
    const id = await get(LAST, db());
    return typeof id === 'string' ? id : null;
  },

  async setLastOpened(id: Id): Promise<void> {
    await set(LAST, id, db());
  },
};

export type SketchbookApi = typeof sketchbook;
