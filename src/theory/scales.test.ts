import { describe, expect, it } from 'vitest';
import { pitchClassName, pitchName, scalePitchClasses } from './index';

describe('scales', () => {
  it('lists scale pitch classes from the tonic', () => {
    expect(scalePitchClasses({ tonic: 0, mode: 'major' })).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePitchClasses({ tonic: 9, mode: 'minor' })).toEqual([9, 11, 0, 2, 4, 5, 7]); // A minor
    expect(scalePitchClasses({ tonic: 10, mode: 'major' })).toEqual([10, 0, 2, 3, 5, 7, 9]); // B♭ major
  });
  it('names pitches', () => {
    expect([60, 61, 21, 108, 71].map(pitchName)).toEqual(['C4', 'C#4', 'A0', 'C8', 'B4']);
    expect([0, 1, 9, 11, 12, -1].map(pitchClassName)).toEqual(['C', 'C#', 'A', 'B', 'C', 'B']);
  });
});
