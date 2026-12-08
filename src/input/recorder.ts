// Pure core of recording: raw note events in, quantized notes out. No clock, no engine, no store,
// so every case is a table-driven test (docs/ARCHITECTURE.md §8).
import { type Id, LIMITS, type Midi, type Note, type Tick } from '@/model';

/** One key press or release. `tick` is the position inside the loop when it happened. */
export interface RawEvent {
  kind: 'on' | 'off';
  trackId: Id;
  pitch: Midi;
  velocity: number;
  tick: Tick;
}

export interface QuantizeOptions {
  /** Snap grid in ticks (the piano roll's snap). */
  grid: Tick;
  loopTicks: Tick;
  /** Loop position when recording ended; notes still held are closed there. */
  endTick: Tick;
}

export interface TakeNote {
  trackId: Id;
  note: Omit<Note, 'id'>;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Pair on/off events into notes and snap them to the grid.
 * - Start and end are each rounded to the nearest grid line; the length is at least one grid step.
 * - A start that rounds up to the loop end wraps to tick 0 (it was played just before the seam).
 * - A note released after the loop wrapped (off < on) is cut at the loop end, as playback would (docs §5).
 * - The same pitch pressed twice on the same grid line keeps only the later press.
 */
export function quantizeTake(events: RawEvent[], opts: QuantizeOptions): TakeNote[] {
  const { grid, loopTicks, endTick } = opts;
  const open = new Map<string, RawEvent>();
  const raw: Array<{ on: RawEvent; end: Tick }> = [];
  const key = (e: RawEvent) => `${e.trackId}:${e.pitch}`;

  for (const e of events) {
    const k = key(e);
    const held = open.get(k);
    if (e.kind === 'on') {
      // A second "on" without an "off" (a stuck key or a repeat): close the first one here.
      if (held) raw.push({ on: held, end: e.tick < held.tick ? loopTicks : e.tick });
      open.set(k, e);
    } else if (held) {
      raw.push({ on: held, end: e.tick < held.tick ? loopTicks : e.tick });
      open.delete(k);
    }
  }
  for (const held of open.values()) {
    raw.push({ on: held, end: endTick < held.tick ? loopTicks : endTick });
  }

  const byOnset = new Map<string, TakeNote>();
  for (const { on, end } of raw) {
    let start = Math.round(on.tick / grid) * grid;
    let qEnd = Math.round(end / grid) * grid;
    if (start >= loopTicks) {
      start = 0;
      qEnd -= loopTicks; // the whole note moved past the seam with its start
    }
    const duration = clamp(Math.max(grid, qEnd - start), 1, loopTicks - start);
    byOnset.set(`${on.trackId}:${on.pitch}:${start}`, {
      trackId: on.trackId,
      note: {
        pitch: clamp(on.pitch, LIMITS.minPitch, LIMITS.maxPitch),
        start,
        duration,
        velocity: clamp(Math.round(on.velocity), 1, 127),
      },
    });
  }
  return [...byOnset.values()].sort(
    (a, b) => a.note.start - b.note.start || a.note.pitch - b.note.pitch,
  );
}

/**
 * Overdub merge: a take only adds. A recorded note replaces an existing one with the same pitch and
 * start (so replaying a part does not stack doubles); everything else is left alone.
 */
export function mergeTake(
  existing: Note[],
  take: Array<Omit<Note, 'id'>>,
): { add: Array<Omit<Note, 'id'>>; removeIds: Id[] } {
  const onsets = new Set(take.map((n) => `${n.pitch}:${n.start}`));
  const removeIds = existing.filter((n) => onsets.has(`${n.pitch}:${n.start}`)).map((n) => n.id);
  return { add: take, removeIds };
}
