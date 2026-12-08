// Pure piano-roll geometry (no React, no DOM). Timeline x is measured from the left edge of the
// note area at `scrollTick`; y is measured from the top row (the highest pitch). D-009: SVG, so
// hit-testing is plain arithmetic on these rects.
import { LIMITS, type Midi, type Note, PPQ, type Tick } from '@/model';

export const ROW_H = 16;
export const GUTTER_W = 56;
/** Width of the right-edge resize handle (never more than a third of a short note). */
export const HANDLE_PX = 7;
/** Narrowest a note is drawn, so a 1/64 note stays clickable. */
export const MIN_NOTE_W = 4;
export const ROLL_HEIGHT = (LIMITS.maxPitch - LIMITS.minPitch + 1) * ROW_H;

export interface TimeView {
  pxPerBeat: number;
  scrollTick: Tick;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type HitPart = 'body' | 'resize';
export interface Hit {
  id: string;
  part: HitPart;
}

export const tickToX = (tick: Tick, v: TimeView): number =>
  ((tick - v.scrollTick) / PPQ) * v.pxPerBeat;
export const xToTick = (x: number, v: TimeView): number => (x / v.pxPerBeat) * PPQ + v.scrollTick;
export const pitchToY = (pitch: Midi): number => (LIMITS.maxPitch - pitch) * ROW_H;
/** The row under y, clamped to the playable range. */
export const yToPitch = (y: number): Midi =>
  Math.min(LIMITS.maxPitch, Math.max(LIMITS.minPitch, LIMITS.maxPitch - Math.floor(y / ROW_H)));

/** Round down to a grid line: a click inside a cell lands on that cell's start. */
export const snapFloor = (tick: Tick, grid: Tick): Tick => Math.floor(tick / grid + 1e-9) * grid;
export const snapRound = (tick: Tick, grid: Tick): Tick => Math.round(tick / grid) * grid;

export function noteRect(n: Pick<Note, 'pitch' | 'start' | 'duration'>, v: TimeView): Rect {
  return {
    x: tickToX(n.start, v),
    y: pitchToY(n.pitch),
    w: Math.max(MIN_NOTE_W, (n.duration / PPQ) * v.pxPerBeat),
    h: ROW_H,
  };
}

/** Topmost note at (x, y); later notes draw on top, so they win. */
export function hitTest(
  notes: readonly Pick<Note, 'id' | 'pitch' | 'start' | 'duration'>[],
  x: number,
  y: number,
  v: TimeView,
): Hit | null {
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = notes[i];
    if (!n) continue;
    const r = noteRect(n, v);
    if (x < r.x || x > r.x + r.w || y < r.y || y >= r.y + r.h) continue;
    const handle = Math.min(HANDLE_PX, r.w / 3);
    return { id: n.id, part: x >= r.x + r.w - handle ? 'resize' : 'body' };
  }
  return null;
}

/** Ids of the notes whose rect touches the band (both corners in any order). */
export function notesInBand(
  notes: readonly Pick<Note, 'id' | 'pitch' | 'start' | 'duration'>[],
  a: { x: number; y: number },
  b: { x: number; y: number },
  v: TimeView,
): string[] {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  return notes
    .filter((n) => {
      const r = noteRect(n, v);
      return r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0;
    })
    .map((n) => n.id);
}

interface Span {
  start: Tick;
  pitch: Midi;
}

/**
 * How far a drag moves the selection, in ticks and semitones. The anchor note (the one grabbed)
 * lands on the grid, the others keep their offsets, and nothing leaves [0, loopTicks) or the keyboard.
 */
export function moveDelta(
  selection: readonly Span[],
  anchor: Span,
  dxPx: number,
  dyPx: number,
  v: TimeView,
  grid: Tick,
  loopTicks: Tick,
): { dTick: Tick; dPitch: number } {
  if (selection.length === 0) return { dTick: 0, dPitch: 0 };
  const wanted = snapRound(anchor.start + (dxPx / v.pxPerBeat) * PPQ, grid) - anchor.start;
  const minStart = Math.min(...selection.map((n) => n.start));
  const maxStart = Math.max(...selection.map((n) => n.start));
  const dTick = Math.min(Math.max(wanted, -minStart), Math.max(0, loopTicks - 1 - maxStart));
  const minPitch = Math.min(...selection.map((n) => n.pitch));
  const maxPitch = Math.max(...selection.map((n) => n.pitch));
  const dPitch = Math.min(
    Math.max(0 - Math.round(dyPx / ROW_H) + 0, LIMITS.minPitch - minPitch),
    LIMITS.maxPitch - maxPitch,
  );
  return { dTick, dPitch };
}

/** Change in length for every resized note: the anchor's right edge lands on the grid. */
export function resizeDelta(
  anchor: Pick<Note, 'start' | 'duration'>,
  dxPx: number,
  v: TimeView,
  grid: Tick,
): Tick {
  const end = anchor.start + anchor.duration;
  const newEnd = snapRound(end + (dxPx / v.pxPerBeat) * PPQ, grid);
  return Math.max(grid - anchor.duration, newEnd - end);
}

export const resizedDuration = (duration: Tick, dDur: Tick, grid: Tick): Tick =>
  Math.max(grid, duration + dDur);

export interface GridLines {
  bars: number[];
  beats: number[];
  subs: number[];
}
/** x positions of the lines to draw over [0, widthPx]; subdivisions only when they are not too dense. */
export function gridLines(
  v: TimeView,
  widthPx: number,
  beatsPerBar: number,
  grid: Tick,
  loopTicks: Tick,
): GridLines {
  const out: GridLines = { bars: [], beats: [], subs: [] };
  const first = Math.max(0, Math.floor(v.scrollTick / grid));
  const last = Math.ceil(xToTick(widthPx, v) / grid);
  const barTicks = PPQ * beatsPerBar;
  const showSubs = (grid / PPQ) * v.pxPerBeat >= 8;
  const limit = Math.max(loopTicks, last * grid);
  for (let i = first; i <= last; i++) {
    const t = i * grid;
    if (t > limit) break;
    const x = tickToX(t, v);
    if (t % barTicks === 0) out.bars.push(x);
    else if (t % PPQ === 0) out.beats.push(x);
    else if (showSubs) out.subs.push(x);
  }
  return out;
}

/** Where the vertical scroll starts: melodies around C5, bass around C2. */
export const defaultCenterPitch = (instrument: string): Midi => (instrument === 'bass' ? 36 : 72);
export const scrollTopFor = (pitch: Midi, viewportH: number): number =>
  Math.max(0, pitchToY(pitch) + ROW_H / 2 - viewportH / 2);
