import { describe, expect, it } from 'vitest';
import { filterSketches } from './switcher';

const metas = [
  {
    id: '1',
    name: 'Morning Chords',
    updatedAt: 3,
    bpm: 120,
    key: { tonic: 0, mode: 'major' as const },
  },
  { id: '2', name: 'bass riff', updatedAt: 2, bpm: 90, key: { tonic: 9, mode: 'minor' as const } },
  { id: '3', name: 'Sketch', updatedAt: 1, bpm: 100, key: { tonic: 0, mode: 'major' as const } },
];

describe('filterSketches', () => {
  it('returns everything for an empty query, in the same order', () => {
    expect(filterSketches(metas, '  ').map((m) => m.id)).toEqual(['1', '2', '3']);
  });

  it('matches names case-insensitively as a substring', () => {
    expect(filterSketches(metas, 'CHORD').map((m) => m.id)).toEqual(['1']);
    expect(filterSketches(metas, 'mor').map((m) => m.id)).toEqual(['1']);
  });

  it('returns nothing when no name matches', () => {
    expect(filterSketches(metas, 'zzz')).toEqual([]);
  });
});
