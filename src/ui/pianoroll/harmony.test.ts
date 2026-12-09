import { describe, expect, it } from 'vitest';
import { PPQ } from '@/model';
import { dragRange, harmonyRange, melodySignature, rootBefore } from './harmony';

const BAR = 4 * PPQ;

describe('harmonyRange', () => {
  it('prefers the bar strip range, clamped to the loop', () => {
    expect(harmonyRange([1, 3], [], 4, 4)).toEqual([1, 3]);
    expect(harmonyRange([2, 9], [{ start: 0, duration: 10 }], 4, 4)).toEqual([2, 4]);
    expect(harmonyRange([5, 6], [], 4, 4)).toBeNull();
  });

  it('falls back to the bars the selected notes touch', () => {
    const sel = [
      { start: BAR + PPQ, duration: PPQ },
      { start: 2 * BAR + 3 * PPQ, duration: 2 * PPQ }, // runs into bar 3
    ];
    expect(harmonyRange(null, sel, 4, 8)).toEqual([1, 4]);
    expect(harmonyRange(null, [{ start: 0, duration: BAR }], 4, 8)).toEqual([0, 1]);
    expect(harmonyRange(null, [], 4, 8)).toBeNull();
  });
});

describe('dragRange', () => {
  it('spans anchor and pointer in either direction, inside the loop', () => {
    expect(dragRange(2, 2, 4)).toEqual([2, 3]);
    expect(dragRange(2, 0, 4)).toEqual([0, 3]);
    expect(dragRange(1, 9, 4)).toEqual([1, 4]);
  });
});

describe('rootBefore', () => {
  it('finds the chord just before the range, looping the progression', () => {
    expect(rootBefore('| C | Am | F | G |', 4, 0)).toBeNull();
    expect(rootBefore('| C | Am | F | G |', 4, 2)).toBe(9);
    expect(rootBefore('| C | Am F |', 4, 2)).toBe(5);
    expect(rootBefore('| C | G |', 4, 3)).toBe(0); // bar 2 plays the progression's bar 0 again
    expect(rootBefore('| C | _ |', 4, 2)).toBeNull();
    expect(rootBefore('', 4, 2)).toBeNull();
  });
});

describe('melodySignature', () => {
  it('only sees notes in the range, in any order', () => {
    const a = { pitch: 60, start: 0, duration: PPQ };
    const b = { pitch: 64, start: BAR, duration: PPQ };
    expect(melodySignature([a, b], [1, 2], 4)).toBe(melodySignature([b], [1, 2], 4));
    expect(melodySignature([a, b], [0, 2], 4)).toBe(melodySignature([b, a], [0, 2], 4));
    expect(melodySignature([a], [1, 2], 4)).toBe('');
  });
});
