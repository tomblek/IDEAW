import { PPQ } from './constants';
import type { Sketch, Tick } from './types';

/** Snap grids in ticks: quarter, eighth, sixteenth, eighth-triplet. */
export const GRID = { q: PPQ, e: PPQ / 2, s: PPQ / 4, et: PPQ / 3 } as const;
export type GridId = keyof typeof GRID;

export function ticksPerBar(sketch: Pick<Sketch, 'beatsPerBar'>): Tick {
  return PPQ * sketch.beatsPerBar;
}

/** The loop is [0, loopTicks). */
export function loopTicks(sketch: Pick<Sketch, 'beatsPerBar' | 'lengthBars'>): Tick {
  return ticksPerBar(sketch) * sketch.lengthBars;
}

/** Round to the nearest grid line. `grid` is in ticks (use GRID). */
export function snapTick(t: Tick, grid: Tick): Tick {
  return Math.round(t / grid) * grid;
}
