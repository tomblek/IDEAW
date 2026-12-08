// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSketch } from '@/model';
import { loadInitialSketch } from './boot';
import { LEGACY_LOCAL_KEY } from './legacy';
import { sketchbook } from './sketchbook';

beforeEach(async () => {
  localStorage.clear();
  for (const m of await sketchbook.list()) await sketchbook.remove(m.id);
});

describe('loadInitialSketch', () => {
  it('opens a fresh default sketch when there is nothing', async () => {
    const s = await loadInitialSketch();
    expect(s.tracks.length).toBeGreaterThan(0);
  });

  it('reopens the last-opened sketch, even if another was edited later', async () => {
    const a = { ...createDefaultSketch(), name: 'A', updatedAt: 1 };
    const b = { ...createDefaultSketch(), name: 'B', updatedAt: 2 };
    await sketchbook.save(a);
    await sketchbook.save(b);
    await sketchbook.setLastOpened(a.id);
    expect((await loadInitialSketch()).name).toBe('A');
  });

  it('falls back to the newest sketch when the last-opened one is gone', async () => {
    const a = { ...createDefaultSketch(), name: 'A', updatedAt: 1 };
    const b = { ...createDefaultSketch(), name: 'B', updatedAt: 2 };
    await sketchbook.save(a);
    await sketchbook.save(b);
    await sketchbook.setLastOpened('deleted');
    expect((await loadInitialSketch()).name).toBe('B');
  });

  it('imports the M0 localStorage sketch once, then removes it', async () => {
    const old = { ...createDefaultSketch(), name: 'From M0' };
    localStorage.setItem(LEGACY_LOCAL_KEY, JSON.stringify(old));
    const s = await loadInitialSketch();
    expect(s.id).toBe(old.id);
    expect(localStorage.getItem(LEGACY_LOCAL_KEY)).toBeNull();
    expect((await sketchbook.load(old.id))?.name).toBe('From M0');
  });

  it('ignores an unreadable localStorage sketch', async () => {
    localStorage.setItem(LEGACY_LOCAL_KEY, '{not json');
    const s = await loadInitialSketch();
    expect(s.tracks.length).toBeGreaterThan(0);
  });
});
