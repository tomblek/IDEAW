import { describe, expect, it } from 'vitest';
import { comboOf, normalizeCombo } from './shortcuts';

const ev = (
  code: string,
  mods: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {},
) => ({
  code,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

describe('shortcut combos', () => {
  it('normalizes modifier order and case', () => {
    expect(normalizeCombo('Shift+Mod+Z')).toBe('mod+shift+z');
    expect(normalizeCombo('alt+1')).toBe('alt+1');
    expect(normalizeCombo('Space')).toBe('space');
  });
  it('reads the physical key, so Alt+1 works with Mac dead keys', () => {
    expect(comboOf(ev('Digit1', { altKey: true }))).toBe('alt+1');
    expect(comboOf(ev('KeyZ', { metaKey: true, shiftKey: true }))).toBe('mod+shift+z');
    expect(comboOf(ev('KeyZ', { ctrlKey: true }))).toBe('mod+z');
    expect(comboOf(ev('Space'))).toBe('space');
    expect(comboOf(ev('Escape'))).toBe('esc');
    expect(comboOf(ev('ArrowUp', { shiftKey: true }))).toBe('shift+up');
  });
  it('ignores bare modifiers', () => {
    expect(comboOf(ev('ShiftLeft', { shiftKey: true }))).toBeNull();
  });
});
