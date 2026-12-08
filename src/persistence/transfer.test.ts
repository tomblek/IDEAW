import { describe, expect, it } from 'vitest';
import { createDefaultSketch } from '@/model';
import { fileSafeName, parseSketches, serializeSketches } from './transfer';

describe('JSON transfer', () => {
  it('round-trips a bundle', () => {
    const a = createDefaultSketch();
    const b = { ...createDefaultSketch(), name: 'B', bpm: 140 };
    expect(parseSketches(serializeSketches([a, b]))).toEqual([a, b]);
  });

  it('accepts a single bare sketch', () => {
    const a = createDefaultSketch();
    expect(parseSketches(JSON.stringify(a))).toEqual([a]);
  });

  it('migrates and clamps what it reads', () => {
    const a = { ...createDefaultSketch(), bpm: 9999 };
    expect(parseSketches(JSON.stringify(a))[0]?.bpm).toBeLessThan(9999);
  });

  it('rejects bad input with a readable message', () => {
    expect(() => parseSketches('nope')).toThrow('not valid JSON');
    expect(() => parseSketches('{"sketches": []}')).toThrow('No sketches');
    expect(() => parseSketches('{"hello": 1}')).toThrow('Sketch 1');
    expect(() => parseSketches('{"schemaVersion": 7, "id": "x"}')).toThrow('Sketch 1');
  });

  it('makes file-safe names', () => {
    expect(fileSafeName('Sketch 12-08 21:14')).toBe('Sketch-12-08-2114');
    expect(fileSafeName('///')).toBe('sketch');
  });
});
