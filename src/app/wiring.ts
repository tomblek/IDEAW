import type { AudioEngine } from '@/engine';
import type { useApp } from '@/store';

/** store → engine (docs/ARCHITECTURE.md §1): every sketch change rebuilds the schedule (D-010). */
export function wireEngineToStore(engine: AudioEngine, store: typeof useApp): () => void {
  return store.subscribe(
    (s) => s.sketch,
    (sketch) => engine.setSketch(sketch),
    { fireImmediately: true },
  );
}
