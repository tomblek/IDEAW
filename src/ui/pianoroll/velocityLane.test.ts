import { describe, expect, it } from 'vitest';
import { PPQ } from '@/model';
import {
  BAR_W,
  barRect,
  clampShift,
  clampVelocity,
  dragToDelta,
  hitBar,
  LANE_H,
  VEL_MAX,
  VEL_MIN,
  velocityToHeight,
  velocityToY,
  yToVelocity,
} from './velocityLane';

const view = { pxPerBeat: 48, scrollTick: 0 };

describe('value <-> pixel', () => {
  it('taller means louder, and the loudest bar fits the lane', () => {
    expect(velocityToHeight(127)).toBeGreaterThan(velocityToHeight(64));
    expect(velocityToHeight(64)).toBeGreaterThan(velocityToHeight(1));
    expect(velocityToY(127)).toBeGreaterThanOrEqual(0);
    expect(velocityToHeight(1)).toBeGreaterThan(0);
  });
  it('round-trips every velocity', () => {
    for (let v = VEL_MIN; v <= VEL_MAX; v++) expect(yToVelocity(velocityToY(v))).toBe(v);
  });
  it('clamps pointers above and below the lane', () => {
    expect(yToVelocity(-500)).toBe(VEL_MAX);
    expect(yToVelocity(LANE_H + 500)).toBe(VEL_MIN);
  });
  it('clamps and rounds values', () => {
    expect(clampVelocity(0)).toBe(1);
    expect(clampVelocity(200)).toBe(127);
    expect(clampVelocity(99.6)).toBe(100);
  });
  it('a drag up is a positive delta, down negative, none is zero', () => {
    expect(dragToDelta(-10)).toBeGreaterThan(0);
    expect(dragToDelta(10)).toBeLessThan(0);
    expect(dragToDelta(0)).toBe(0);
    expect(dragToDelta(-10) + dragToDelta(10)).toBe(0);
  });
});

describe('clampShift', () => {
  it('passes a shift that fits', () => {
    expect(clampShift([60, 80, 100], 10)).toBe(10);
    expect(clampShift([60, 80, 100], -10)).toBe(-10);
  });
  it('stops the whole group when its loudest note hits 127', () => {
    expect(clampShift([60, 100, 120], 30)).toBe(7);
  });
  it('stops the whole group when its quietest note hits 1', () => {
    expect(clampShift([5, 100], -30)).toBe(-4);
  });
  it('keeps the offsets: applying the clamped shift preserves differences', () => {
    const vs = [40, 90, 120];
    const d = clampShift(vs, 50);
    const out = vs.map((v) => v + d);
    expect((out[1] ?? 0) - (out[0] ?? 0)).toBe(50);
    expect(Math.max(...out)).toBe(127);
  });
  it('a lone note just stops at the edge, and nothing means no shift', () => {
    expect(clampShift([120], 50)).toBe(7);
    expect(clampShift([], 50)).toBe(0);
  });
});

describe('bars and hit testing', () => {
  it('puts the bar at the note start and scales with zoom and scroll', () => {
    expect(barRect({ start: PPQ, velocity: 100 }, view).x).toBe(48);
    expect(barRect({ start: PPQ, velocity: 100 }, { pxPerBeat: 96, scrollTick: 0 }).x).toBe(96);
    expect(barRect({ start: PPQ, velocity: 100 }, { pxPerBeat: 48, scrollTick: PPQ }).x).toBe(0);
    const r = barRect({ start: 0, velocity: 100 }, view);
    expect(r.w).toBe(BAR_W);
    expect(r.y + r.h).toBeLessThan(LANE_H);
  });
  const notes = [
    { id: 'a', start: 0, velocity: 100 },
    { id: 'b', start: PPQ, velocity: 50 },
  ];
  it('hits the bar in the column under x, none elsewhere', () => {
    expect(hitBar(notes, 3, 30, view)).toBe('a');
    expect(hitBar(notes, 48 + 3, 30, view)).toBe('b');
    expect(hitBar(notes, 30, 30, view)).toBeNull();
  });
  it('allows a little slop either side of a bar', () => {
    expect(hitBar(notes, -2, 30, view)).toBe('a');
    expect(hitBar(notes, BAR_W + 2, 30, view)).toBe('a');
    expect(hitBar(notes, BAR_W + 4, 30, view)).toBeNull();
  });
  it('among bars stacked at one start the one whose top is nearest y wins', () => {
    const stack = [
      { id: 'loud', start: 0, velocity: 120 },
      { id: 'soft', start: 0, velocity: 30 },
    ];
    expect(hitBar(stack, 3, velocityToY(120), view)).toBe('loud');
    expect(hitBar(stack, 3, velocityToY(30), view)).toBe('soft');
  });
  it('later notes win exact ties', () => {
    const stack = [
      { id: 'first', start: 0, velocity: 100 },
      { id: 'second', start: 0, velocity: 100 },
    ];
    expect(hitBar(stack, 3, 20, view)).toBe('second');
  });
});
