import { describe, expect, it } from 'vitest';
import { pushTap, TAP_RESET_MS, tapTempo } from './tapTempo';

describe('tapTempo', () => {
  it('needs two taps', () => {
    expect(tapTempo([])).toBeNull();
    expect(tapTempo([1000])).toBeNull();
  });

  it('reads 500 ms gaps as 120 BPM', () => {
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
  });

  it('averages uneven taps', () => {
    // gaps 480 and 520 → mean 500 → 120
    expect(tapTempo([0, 480, 1000])).toBe(120);
  });

  it('clamps to the sketch BPM range', () => {
    expect(tapTempo([0, 10])).toBe(240);
    expect(tapTempo([0, 5000])).toBe(40);
  });
});

describe('pushTap', () => {
  it('keeps taps inside the reset window', () => {
    expect(pushTap([0], 1000)).toEqual([0, 1000]);
  });

  it('starts over after a long pause', () => {
    expect(pushTap([0, 500], 500 + TAP_RESET_MS + 1)).toEqual([500 + TAP_RESET_MS + 1]);
  });

  it('keeps at most five taps', () => {
    let taps: number[] = [];
    for (let t = 0; t < 10; t++) taps = pushTap(taps, t * 400);
    expect(taps).toHaveLength(5);
    expect(taps.at(-1)).toBe(9 * 400);
  });
});
