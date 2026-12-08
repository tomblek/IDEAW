import { describe, expect, it } from 'vitest';
import { GHOST_REACH, inGhostRange } from './chordGhosts';

describe('inGhostRange', () => {
  it('tints one octave either side of the home pitch, not every octave', () => {
    expect(inGhostRange(72, 72)).toBe(true);
    expect(inGhostRange(72 - GHOST_REACH, 72)).toBe(true);
    expect(inGhostRange(72 + GHOST_REACH, 72)).toBe(true);
    expect(inGhostRange(72 + GHOST_REACH + 1, 72)).toBe(false);
    expect(inGhostRange(36, 72)).toBe(false);
    expect(inGhostRange(36, 36)).toBe(true);
  });
});
