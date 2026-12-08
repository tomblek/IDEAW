import { describe, expect, it } from 'vitest';
import { buildEvents, noteKey, offTick, reconcile, soundingAt } from './events';
import type { ScheduledNote } from './types';

const n = (pitch: number, start: number, duration: number, trackId = 't'): ScheduledNote => ({
  trackId,
  pitch,
  start,
  duration,
  velocity: 100,
});

describe('buildEvents', () => {
  it('puts the off one tick before the nominal end', () => {
    expect(offTick(n(60, 0, 480))).toBe(479);
    expect(offTick(n(60, 100, 2))).toBe(101);
  });
  it('emits on/off pairs in time order, offs before ons on a tie', () => {
    const ev = buildEvents([n(60, 0, 480), n(60, 480, 480)]);
    expect(ev.map((e) => [e.tick, e.type])).toEqual([
      [0, 'on'],
      [479, 'off'],
      [480, 'on'],
      [959, 'off'],
    ]);
  });
  it('never ends a note at or after the loop end when the schedule is clipped', () => {
    const loop = 1920;
    const ev = buildEvents([n(60, loop - 480, 480)]);
    expect(Math.max(...ev.map((e) => e.tick))).toBeLessThan(loop);
  });
  it('orders an off before an on at the same tick', () => {
    const ev = buildEvents([n(60, 0, 11), n(62, 10, 100)]);
    const at10 = ev.filter((e) => e.tick === 10).map((e) => e.type);
    expect(at10).toEqual(['off', 'on']);
  });
});

describe('soundingAt', () => {
  const sched = [n(60, 0, 480), n(64, 240, 480)];
  it('lists notes that have started and not yet been released', () => {
    expect(soundingAt(sched, 100).map((x) => x.pitch)).toEqual([60]);
    expect(soundingAt(sched, 300).map((x) => x.pitch)).toEqual([60, 64]);
    expect(soundingAt(sched, 600).map((x) => x.pitch)).toEqual([64]);
    expect(soundingAt(sched, 800)).toEqual([]);
  });
});

describe('reconcile (live edits)', () => {
  const held = (...keys: Array<[string, number]>) =>
    new Map(keys.map(([trackId, pitch]) => [noteKey(trackId, pitch), { trackId, pitch }]));

  it('does nothing when the schedule matches what is sounding', () => {
    const r = reconcile(held(['t', 60]), [n(60, 0, 480)], 100);
    expect(r).toEqual({ release: [], attack: [] });
  });
  it('releases a voice whose note was deleted', () => {
    const r = reconcile(held(['t', 60]), [], 100);
    expect(r.release).toEqual([{ trackId: 't', pitch: 60 }]);
    expect(r.attack).toEqual([]);
  });
  it('releases a voice whose note moved away from the playhead', () => {
    const r = reconcile(held(['t', 60]), [n(60, 960, 480)], 100);
    expect(r.release).toHaveLength(1);
    expect(r.attack).toEqual([]);
  });
  it('starts a note that was drawn under the playhead', () => {
    const r = reconcile(held(), [n(67, 0, 960)], 100);
    expect(r.attack.map((x) => x.pitch)).toEqual([67]);
    expect(r.release).toEqual([]);
  });
  it('does not attack notes that start later, the transport will', () => {
    expect(reconcile(held(), [n(67, 500, 100)], 100).attack).toEqual([]);
  });
  it('treats the same pitch on different tracks as different voices', () => {
    const r = reconcile(held(['a', 60]), [n(60, 0, 480, 'b')], 100);
    expect(r.release).toEqual([{ trackId: 'a', pitch: 60 }]);
    expect(r.attack.map((x) => x.trackId)).toEqual(['b']);
  });
  it('releases everything when a track is muted (empty schedule)', () => {
    const r = reconcile(held(['t', 60], ['t', 64], ['t', 67]), [], 300);
    expect(r.release).toHaveLength(3);
  });
});
