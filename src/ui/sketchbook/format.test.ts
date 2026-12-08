import { describe, expect, it } from 'vitest';
import { distinctName, filterSketches, timeAgo, variationName } from './format';

describe('timeAgo', () => {
  const now = Date.UTC(2026, 11, 8, 12, 0, 0);
  it.each([
    [10_000, 'just now'],
    [3 * 60_000, '3 min ago'],
    [2 * 3_600_000, '2 h ago'],
    [30 * 3_600_000, 'yesterday'],
    [5 * 86_400_000, '5 days ago'],
    [30 * 86_400_000, '2026-11-08'],
  ])('%i ms ago → %s', (ago, text) => {
    expect(timeAgo(now - ago, now)).toBe(text);
  });
});

describe('variationName', () => {
  it('numbers variations from 2 and skips taken names', () => {
    expect(variationName('Dreamy', ['Dreamy'])).toBe('Dreamy 2');
    expect(variationName('Dreamy', ['Dreamy', 'Dreamy 2'])).toBe('Dreamy 3');
    expect(variationName('Dreamy 2', ['Dreamy', 'Dreamy 2'])).toBe('Dreamy 3');
  });
});

describe('distinctName', () => {
  it('keeps a free name', () => {
    expect(distinctName('Sketch 12-08 21:14', ['Sketch 12-08 21:13'])).toBe('Sketch 12-08 21:14');
  });
  it('adds (2), (3)… for a taken name', () => {
    const base = 'Sketch 12-08 21:14';
    expect(distinctName(base, [base])).toBe(`${base} (2)`);
    expect(distinctName(base, [base, `${base} (2)`])).toBe(`${base} (3)`);
    expect(distinctName(base, [base, `${base} (3)`])).toBe(`${base} (2)`);
  });
});

describe('filterSketches', () => {
  const metas = [
    { name: 'Funky bass', updatedAt: 10 },
    { name: 'Ballad', updatedAt: 30 },
    { name: 'funk 2', updatedAt: 20 },
  ];
  it('lists newest first with an empty query', () => {
    expect(filterSketches(metas, '').map((m) => m.name)).toEqual([
      'Ballad',
      'funk 2',
      'Funky bass',
    ]);
    expect(filterSketches(metas, '   ').map((m) => m.name)).toEqual([
      'Ballad',
      'funk 2',
      'Funky bass',
    ]);
  });
  it('filters by a case-insensitive substring, keeping the order', () => {
    expect(filterSketches(metas, 'FUNK').map((m) => m.name)).toEqual(['funk 2', 'Funky bass']);
    expect(filterSketches(metas, 'zzz')).toEqual([]);
  });
  it('does not mutate its input', () => {
    const copy = [...metas];
    filterSketches(metas, '');
    expect(metas).toEqual(copy);
  });
});
