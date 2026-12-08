import { describe, expect, it } from 'vitest';
import { TAP_RESET_MS, tapTempo } from './tapTempo';

const every = (ms: number, n: number, start = 1000) =>
  Array.from({ length: n }, (_, i) => start + i * ms);

describe('tapTempo', () => {
  const rows: [string, number[], number | null][] = [
    ['no taps', [], null],
    ['one tap is not enough', [1000], null],
    ['two taps 500 ms apart = 120', every(500, 2), 120],
    ['four steady taps at 600 ms = 100', every(600, 4), 100],
    [
      'the mean of the last four intervals (older ones ignored)',
      [0, 1000, 1500, 2000, 2500, 3000],
      120,
    ],
    ['uneven taps average out: 400, 600 = 120', [0, 400, 1000], 120],
    ['a gap over 2 s starts a new session', [0, 500, 1000, 4000, 4500], 120],
    ['a gap of exactly 2 s still counts', [0, TAP_RESET_MS], 40], // 30 BPM clamps up to 40
    ['too fast clamps to 240', every(100, 3), 240],
    ['too slow clamps to 40', [0, 1900], 40],
    ['a gap leaves one tap: not enough', [0, 500, 5000], null],
  ];
  it.each(rows)('%s', (_name, taps, bpm) => {
    expect(tapTempo(taps)).toBe(bpm);
  });

  it('rounds to a whole BPM', () => {
    expect(tapTempo([0, 487])).toBe(123);
  });
});
