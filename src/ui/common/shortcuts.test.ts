// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { comboOf, handleKeyDown, normalizeCombo, registerShortcut } from './shortcuts';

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

describe('handleKeyDown', () => {
  const key = (code: string) => new KeyboardEvent('keydown', { code, cancelable: true });

  it('runs the registered shortcut and prevents the default', () => {
    let runs = 0;
    const off = registerShortcut({ combo: 'q', run: () => void runs++ });
    const e = key('KeyQ');
    expect(handleKeyDown(e)).toBe(true);
    expect(runs).toBe(1);
    expect(e.defaultPrevented).toBe(true);
    off();
  });

  it('ignores an event another handler already prevented (the J↔K rule)', () => {
    let runs = 0;
    const off = registerShortcut({ combo: 'delete', run: () => void runs++ });
    const e = key('Delete');
    e.preventDefault();
    expect(handleKeyDown(e)).toBe(false);
    expect(runs).toBe(0);
    off();
  });
});
