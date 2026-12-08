// The M0 placeholder kept the current sketch in localStorage; import it once, then forget it.
import { migrate, type Sketch } from '@/model';

export const LEGACY_LOCAL_KEY = 'ideaw:current-sketch';

export function readLegacySketch(storage: Pick<Storage, 'getItem'> = localStorage): Sketch | null {
  try {
    const raw = storage.getItem(LEGACY_LOCAL_KEY);
    return raw === null ? null : migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearLegacySketch(storage: Pick<Storage, 'removeItem'> = localStorage): void {
  try {
    storage.removeItem(LEGACY_LOCAL_KEY);
  } catch {
    // Blocked storage: the import is idempotent anyway (same id, same record).
  }
}
