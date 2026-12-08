// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSketch } from '@/model';
import { loadInitialSketch } from './boot';
import { LEGACY_LOCAL_KEY } from './legacy';
import { PENDING_KEY } from './pending';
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

  it('recovers the copy saved while the tab was closing when it is newer than the stored one', async () => {
    const stored = { ...createDefaultSketch(), name: 'Stored', updatedAt: 1 };
    await sketchbook.save(stored);
    await sketchbook.setLastOpened(stored.id);
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ...stored, bpm: 140, updatedAt: 2 }));
    const s = await loadInitialSketch();
    expect(s.bpm).toBe(140);
    expect((await sketchbook.load(stored.id))?.bpm).toBe(140);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('drops a closing-tab copy that is older than the stored sketch', async () => {
    const stored = { ...createDefaultSketch(), name: 'Stored', bpm: 120, updatedAt: 5 };
    await sketchbook.save(stored);
    await sketchbook.setLastOpened(stored.id);
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ...stored, bpm: 90, updatedAt: 2 }));
    expect((await loadInitialSketch()).bpm).toBe(120);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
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
