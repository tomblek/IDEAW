import { describe, expect, it } from 'vitest';
import { FLOOR_DB, volumeToDb } from './levels';

describe('volumeToDb', () => {
  it('is unity at 1 and silent at 0', () => {
    expect(volumeToDb(1)).toBeCloseTo(0);
    expect(volumeToDb(0)).toBe(FLOOR_DB);
  });
  it('is monotonic and the 0.8 default sits a few dB under unity', () => {
    let prev = Number.NEGATIVE_INFINITY;
    for (let v = 0; v <= 1.0001; v += 0.05) {
      const db = volumeToDb(v);
      expect(db).toBeGreaterThanOrEqual(prev);
      prev = db;
    }
    expect(volumeToDb(0.8)).toBeCloseTo(-3.88, 1);
  });
  it('clamps out-of-range input', () => {
    expect(volumeToDb(2)).toBeCloseTo(0);
    expect(volumeToDb(-1)).toBe(FLOOR_DB);
  });
});
