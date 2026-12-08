// Tap tempo (Phase 3): the average of the last few tap gaps. A pause longer than TAP_RESET_MS starts over.
import { LIMITS } from '@/model';

export const TAP_RESET_MS = 2000;
const MAX_GAPS = 4;

/** Keeps the taps that still count, plus `now`. */
export function pushTap(taps: number[], now: number): number[] {
  const last = taps.at(-1);
  const fresh = last !== undefined && now - last <= TAP_RESET_MS ? taps : [];
  return [...fresh, now].slice(-(MAX_GAPS + 1));
}

/** BPM from the taps (ms timestamps, oldest first), clamped to the sketch limits. Null until there are two taps. */
export function tapTempo(taps: number[]): number | null {
  if (taps.length < 2) return null;
  const gaps: number[] = [];
  for (let i = 1; i < taps.length; i++) gaps.push((taps[i] ?? 0) - (taps[i - 1] ?? 0));
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (mean <= 0) return null;
  const bpm = Math.round(60000 / mean);
  return Math.min(LIMITS.maxBpm, Math.max(LIMITS.minBpm, bpm));
}
