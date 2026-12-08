// Pure geometry for the velocity lane (no React, no DOM). One bar per note, left edge at the note's
// start; bar height encodes velocity 1–127. y is measured from the top of the lane.
import type { Note } from '@/model';
import { type TimeView, tickToX } from './geometry';

export const LANE_H = 72;
const PAD = 6;
/** Height of the bar at velocity 1, so the quietest note is still visible and grabbable. */
const MIN_BAR = 3;
export const BAR_W = 7;
/** Extra pixels either side of a bar that still count as a hit. */
const HIT_SLOP = 2;
export const VEL_MIN = 1;
export const VEL_MAX = 127;

export const clampVelocity = (v: number): number =>
  Math.min(VEL_MAX, Math.max(VEL_MIN, Math.round(v)));

/** Pixels of bar height per velocity step. */
const pxPerStep = (laneH: number): number => (laneH - 2 * PAD - MIN_BAR) / (VEL_MAX - VEL_MIN);

export const velocityToHeight = (velocity: number, laneH: number = LANE_H): number =>
  MIN_BAR + (clampVelocity(velocity) - VEL_MIN) * pxPerStep(laneH);

/** y of the top of the bar (the bars grow up from the bottom padding). */
export const velocityToY = (velocity: number, laneH: number = LANE_H): number =>
  laneH - PAD - velocityToHeight(velocity, laneH);

/** The velocity a pointer at y means (clamped to 1–127). Inverse of `velocityToY`. */
export const yToVelocity = (y: number, laneH: number = LANE_H): number =>
  clampVelocity(VEL_MIN + (laneH - PAD - MIN_BAR - y) / pxPerStep(laneH));

/** How many velocity steps a vertical drag of dyPx means (dragging up is positive). */
export const dragToDelta = (dyPx: number, laneH: number = LANE_H): number =>
  Math.round(-dyPx / pxPerStep(laneH)) || 0; // `|| 0` turns -0 into 0

/**
 * Pull a shift into range for the whole group, so every note moves by the same amount
 * and keeps its offsets (like D-039); a lone note just stops at 1 or 127.
 */
export function clampShift(velocities: readonly number[], delta: number): number {
  if (velocities.length === 0) return 0;
  const lo = VEL_MIN - Math.min(...velocities);
  const hi = VEL_MAX - Math.max(...velocities);
  return Math.min(Math.max(delta, lo), hi);
}

export interface Bar {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function barRect(
  n: Pick<Note, 'start' | 'velocity'>,
  v: TimeView,
  laneH: number = LANE_H,
): Bar {
  return {
    x: tickToX(n.start, v),
    y: velocityToY(n.velocity, laneH),
    w: BAR_W,
    h: velocityToHeight(n.velocity, laneH),
  };
}

/**
 * The bar a pointer at (x, y) means. Bars whose column is under x compete; the one whose top is
 * nearest y wins (so stacked chord notes at one start are all reachable), later notes on ties.
 */
export function hitBar(
  notes: readonly Pick<Note, 'id' | 'start' | 'velocity'>[],
  x: number,
  y: number,
  v: TimeView,
  laneH: number = LANE_H,
): string | null {
  let best: { id: string; d: number } | null = null;
  for (const n of notes) {
    const bx = tickToX(n.start, v);
    if (x < bx - HIT_SLOP || x > bx + BAR_W + HIT_SLOP) continue;
    const d = Math.abs(y - velocityToY(n.velocity, laneH));
    if (!best || d <= best.d) best = { id: n.id, d };
  }
  return best?.id ?? null;
}
