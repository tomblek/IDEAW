// Pure level maths, kept out of tone.ts so it can be unit-tested in Node.

/** Below this linear volume a track is treated as silent (avoids -Infinity dB). */
export const SILENT_BELOW = 0.001;
export const FLOOR_DB = -60;

/**
 * Track volume (linear 0–1, default 0.8) → channel dB. Squared taper: a slider feels
 * more even than a plain gain curve, and 1.0 is exactly 0 dB (unity).
 */
export function volumeToDb(volume: number): number {
  const v = Math.min(1, Math.max(0, volume));
  if (v < SILENT_BELOW) return FLOOR_DB;
  return Math.max(FLOOR_DB, 20 * Math.log10(v * v));
}
