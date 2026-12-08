import { describe, expect, it } from 'vitest';
import { GRID, LIMITS, PPQ } from '@/model';
import {
  gridLines,
  hitTest,
  moveDelta,
  noteRect,
  notesInBand,
  pitchToY,
  ROW_H,
  resizeDelta,
  resizedDuration,
  snapFloor,
  tickToX,
  xToTick,
  yToPitch,
} from './geometry';

const v = { pxPerBeat: 48, scrollTick: 0 };
const note = (id: string, pitch: number, start: number, duration: number) => ({
  id,
  pitch,
  start,
  duration,
});

describe('coordinates', () => {
  it('maps ticks and x both ways, honouring scroll', () => {
    expect(tickToX(PPQ, v)).toBe(48);
    expect(xToTick(48, v)).toBe(PPQ);
    const scrolled = { pxPerBeat: 48, scrollTick: PPQ * 2 };
    expect(tickToX(PPQ * 2, scrolled)).toBe(0);
    expect(xToTick(0, scrolled)).toBe(PPQ * 2);
  });
  it('puts the highest pitch at the top and clamps y to the keyboard', () => {
    expect(pitchToY(LIMITS.maxPitch)).toBe(0);
    expect(yToPitch(0)).toBe(LIMITS.maxPitch);
    expect(yToPitch(pitchToY(60) + ROW_H - 1)).toBe(60);
    expect(yToPitch(-50)).toBe(LIMITS.maxPitch);
    expect(yToPitch(99999)).toBe(LIMITS.minPitch);
  });
  it('snapFloor lands a click on the start of its cell', () => {
    expect(snapFloor(GRID.e + 239, GRID.e)).toBe(GRID.e);
    expect(snapFloor(GRID.e * 2, GRID.e)).toBe(GRID.e * 2);
    expect(snapFloor(GRID.et * 3, GRID.et)).toBe(GRID.et * 3); // triplet grid has no float drift
  });
});

describe('hitTest', () => {
  const notes = [note('a', 60, 0, PPQ), note('b', 60, PPQ / 2, PPQ)]; // b overlaps a and draws on top
  const y = pitchToY(60) + 4;
  it('finds the body and the right-edge handle', () => {
    expect(hitTest([note('a', 60, 0, PPQ)], 10, y, v)).toEqual({ id: 'a', part: 'body' });
    expect(hitTest([note('a', 60, 0, PPQ)], 47, y, v)).toEqual({ id: 'a', part: 'resize' });
  });
  it('misses other rows and gaps', () => {
    expect(hitTest(notes, 10, pitchToY(61) + 4, v)).toBeNull();
    expect(hitTest(notes, 200, y, v)).toBeNull();
  });
  it('prefers the note drawn last when they overlap', () => {
    expect(hitTest(notes, 30, y, v)?.id).toBe('b');
  });
  it('keeps a body area on very short notes', () => {
    const tiny = [note('t', 60, 0, GRID.s / 4)];
    expect(hitTest(tiny, 0.5, y, v)?.part).toBe('body');
  });
});

describe('notesInBand', () => {
  it('selects every note the band touches, in either corner order', () => {
    const notes = [note('a', 60, 0, PPQ), note('b', 64, PPQ * 2, PPQ), note('c', 72, 0, PPQ)];
    const p = (pitch: number, beat: number) => ({ x: beat * 48, y: pitchToY(pitch) + 1 });
    expect(notesInBand(notes, p(65, 3.5), p(59, 0.5), v).sort()).toEqual(['a', 'b']);
    expect(notesInBand(notes, p(59, 0.5), p(65, 3.5), v).sort()).toEqual(['a', 'b']);
  });
});

describe('moveDelta', () => {
  const sel = [note('a', 60, GRID.e * 4, GRID.e), note('b', 64, GRID.e * 6, GRID.e)];
  const loop = PPQ * 16;
  it('snaps the anchor to the grid and keeps the offsets', () => {
    // 1/8 grid = 24 px at 48 px/beat; drag 30 px right => one grid step
    expect(moveDelta(sel, sel[0] as never, 30, 0, v, GRID.e, loop)).toEqual({
      dTick: GRID.e,
      dPitch: 0,
    });
  });
  it('moves by whole rows of pitch (up = higher)', () => {
    expect(moveDelta(sel, sel[0] as never, 0, -ROW_H * 2.4, v, GRID.e, loop).dPitch).toBe(2);
    expect(moveDelta(sel, sel[0] as never, 0, ROW_H * 3, v, GRID.e, loop).dPitch).toBe(-3);
  });
  it('never moves before 0 or past the loop, or off the keyboard', () => {
    expect(moveDelta(sel, sel[0] as never, -9999, 0, v, GRID.e, loop).dTick).toBe(-GRID.e * 4);
    const d = moveDelta(sel, sel[0] as never, 99999, 0, v, GRID.e, loop);
    expect(GRID.e * 6 + d.dTick).toBe(loop - 1);
    const top = [note('x', LIMITS.maxPitch, 0, GRID.e)];
    expect(moveDelta(top, top[0] as never, 0, -999, v, GRID.e, loop).dPitch).toBe(0);
  });
  it('is a no-op for an empty selection', () => {
    expect(moveDelta([], note('z', 60, 0, 1), 50, 50, v, GRID.e, loop)).toEqual({
      dTick: 0,
      dPitch: 0,
    });
  });
});

describe('resize', () => {
  const n = note('a', 60, 0, PPQ);
  it('snaps the right edge and never shrinks below one grid step', () => {
    expect(resizeDelta(n, 24, v, GRID.e)).toBe(GRID.e);
    expect(resizeDelta(n, -9999, v, GRID.e)).toBe(GRID.e - PPQ);
    expect(resizedDuration(PPQ, GRID.e - PPQ, GRID.e)).toBe(GRID.e);
  });
  it('shrinks every selected note by the same amount, within the minimum', () => {
    expect(resizedDuration(GRID.e, -GRID.e, GRID.e)).toBe(GRID.e);
    expect(resizedDuration(PPQ * 2, -PPQ, GRID.e)).toBe(PPQ);
  });
});

describe('noteRect', () => {
  it('has a minimum width', () => {
    expect(noteRect(note('a', 60, 0, 1), v).w).toBeGreaterThan(0);
    expect(noteRect(note('a', 60, PPQ, PPQ), v)).toMatchObject({ x: 48, w: 48, h: ROW_H });
  });
});

describe('gridLines', () => {
  it('separates bar, beat and subdivision lines', () => {
    const g = gridLines(v, 48 * 8, 4, GRID.e, PPQ * 16);
    expect(g.bars).toEqual([0, 48 * 4, 48 * 8]);
    expect(g.beats).toEqual([48, 96, 144, 240, 288, 336]);
    expect(g.subs).toHaveLength(8);
  });
  it('drops subdivisions when zoomed far out', () => {
    expect(gridLines({ pxPerBeat: 12, scrollTick: 0 }, 200, 4, GRID.s, PPQ * 16).subs).toEqual([]);
  });
  it('counts the 3/4 bar line correctly', () => {
    expect(gridLines(v, 48 * 6, 3, GRID.q, PPQ * 12).bars).toEqual([0, 48 * 3, 48 * 6]);
  });
});
