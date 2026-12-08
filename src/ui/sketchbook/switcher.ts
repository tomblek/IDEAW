// Quick switcher filter (Phase 3): case-insensitive name match, the sketchbook's order kept (newest edit first).
import type { SketchMetaView } from './service';

export function filterSketches(metas: SketchMetaView[], query: string): SketchMetaView[] {
  const q = query.trim().toLowerCase();
  if (!q) return metas;
  return metas.filter((m) => m.name.toLowerCase().includes(q));
}
