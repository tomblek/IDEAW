import { describe, expect, it } from 'vitest';
import { GRID, PPQ } from '@/model';
import { mergeTake, quantizeTake, type RawEvent } from './recorder';

const LOOP = PPQ * 4 * 2; // 2 bars
const T = 'trk';
const on = (pitch: number, tick: number, velocity = 100): RawEvent => ({
  kind: 'on',
  trackId: T,
  pitch,
  velocity,
  tick,
});
const off = (pitch: number, tick: number): RawEvent => ({
  kind: 'off',
  trackId: T,
  pitch,
  velocity: 0,
  tick,
});
const q = (events: RawEvent[], grid: number = GRID.e, endTick = 0) =>
  quantizeTake(events, { grid, loopTicks: LOOP, endTick }).map((t) => [
    t.note.pitch,
    t.note.start,
    t.note.duration,
  ]);

describe('quantizeTake', () => {
  it('snaps start and end to the nearest grid line', () => {
    // on at 250 (→ 240), off at 700 (→ 720): 480 long
    expect(q([on(60, 250), off(60, 700)])).toEqual([[60, GRID.e, 480]]);
  });
  it('rounds early notes down and late notes up', () => {
    expect(q([on(60, 100), off(60, 300)])).toEqual([[60, 0, GRID.e]]);
    expect(q([on(60, 130), off(60, 560)])).toEqual([[60, 240, 240]]);
  });
  it('never makes a note shorter than one grid step', () => {
    expect(q([on(60, 480), off(60, 490)], GRID.s)).toEqual([[60, 480, GRID.s]]);
  });
  it('works on the triplet grid', () => {
    expect(q([on(64, 170), off(64, 330)], GRID.et)).toEqual([[64, 160, 160]]);
  });
  it('wraps a start that rounds up to the loop end back to tick 0', () => {
    expect(q([on(60, LOOP - 50), off(60, LOOP - 10)])).toEqual([[60, 0, GRID.e]]);
  });
  it('cuts a note held across the loop seam at the loop end', () => {
    expect(q([on(60, LOOP - 480), off(60, 300)])).toEqual([[60, LOOP - 480, 480]]);
  });
  it('closes notes still held at the end of the take', () => {
    expect(q([on(60, 0)], GRID.e, 960)).toEqual([[60, 0, 960]]);
  });
  it('closes a repeated on without an off', () => {
    expect(q([on(60, 0), on(60, 480), off(60, 960)])).toEqual([
      [60, 0, 480],
      [60, 480, 480],
    ]);
  });
  it('pairs the same pitch on different tracks separately', () => {
    const out = quantizeTake(
      [
        on(60, 0),
        { ...on(60, 0), trackId: 'other' },
        off(60, 480),
        { ...off(60, 480), trackId: 'other' },
      ],
      { grid: GRID.e, loopTicks: LOOP, endTick: 0 },
    );
    expect(out.map((t) => t.trackId).sort()).toEqual(['other', 'trk']);
  });
  it('keeps the later press when two land on the same grid line', () => {
    const out = quantizeTake([on(60, 10, 40), off(60, 20), on(60, 30, 90), off(60, 500)], {
      grid: GRID.e,
      loopTicks: LOOP,
      endTick: 0,
    });
    expect(out).toHaveLength(1);
    expect(out[0]?.note.velocity).toBe(90);
  });
  it('clamps velocity to 1–127 and sorts by start then pitch', () => {
    const out = quantizeTake(
      [on(64, 480, 0), off(64, 960), on(60, 0, 200), off(60, 480), on(62, 0), off(62, 480)],
      {
        grid: GRID.e,
        loopTicks: LOOP,
        endTick: 0,
      },
    );
    expect(out.map((t) => [t.note.pitch, t.note.start, t.note.velocity])).toEqual([
      [60, 0, 127],
      [62, 0, 100],
      [64, 480, 1],
    ]);
  });
  it('ignores an off with no on and an empty take', () => {
    expect(q([off(60, 100)])).toEqual([]);
    expect(q([])).toEqual([]);
  });
});

describe('mergeTake (overdub)', () => {
  const existing = [
    { id: 'a', pitch: 60, start: 0, duration: 480, velocity: 90 },
    { id: 'b', pitch: 62, start: 480, duration: 480, velocity: 90 },
  ];
  it('adds new notes and leaves other notes alone', () => {
    const take = [{ pitch: 64, start: 960, duration: 480, velocity: 100 }];
    expect(mergeTake(existing, take)).toEqual({ add: take, removeIds: [] });
  });
  it('replaces an existing note with the same pitch and start', () => {
    const take = [{ pitch: 60, start: 0, duration: 240, velocity: 100 }];
    expect(mergeTake(existing, take).removeIds).toEqual(['a']);
  });
  it('keeps a different pitch at the same start', () => {
    expect(
      mergeTake(existing, [{ pitch: 64, start: 0, duration: 240, velocity: 100 }]).removeIds,
    ).toEqual([]);
  });
});
