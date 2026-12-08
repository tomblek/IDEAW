import { describe, expect, it } from 'vitest';
import { timeAgo, variationName } from './format';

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
