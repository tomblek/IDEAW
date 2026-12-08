import { LIMITS } from '@/model';

/** A pause longer than this ends a tap session; the next tap starts a new one. */
export const TAP_RESET_MS = 2000;
const MAX_INTERVALS = 4;
const MIN_BPM = LIMITS.minBpm;
const MAX_BPM = LIMITS.maxBpm;

/** The taps that belong to the current session: everything after the last gap over TAP_RESET_MS. */
export function currentSession(taps: readonly number[]): number[] {
  let start = 0;
  for (let i = 1; i < taps.length; i++) {
    if ((taps[i] as number) - (taps[i - 1] as number) > TAP_RESET_MS) start = i;
  }
  return taps.slice(start);
}

/**
 * BPM from tap timestamps (ms): the mean of the last four intervals of the current session,
 * rounded and clamped to 40–240. `null` until there are two taps in the session.
 */
export function tapTempo(taps: readonly number[]): number | null {
  const session = currentSession(taps);
  if (session.length < 2) return null;
  const intervals = session.slice(1).map((t, i) => t - (session[i] as number));
  const last = intervals.slice(-MAX_INTERVALS);
  const mean = last.reduce((a, b) => a + b, 0) / last.length;
  if (mean <= 0) return null;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(60_000 / mean)));
}
