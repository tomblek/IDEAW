import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSketch, createNote, ops } from '@/model';
import { sketchbook } from './sketchbook';

const make = (name: string, updatedAt: number) => ({
  ...createDefaultSketch(new Date(2026, 11, 8, 10, 0)),
  name,
  updatedAt,
});

beforeEach(async () => {
  for (const m of await sketchbook.list()) await sketchbook.remove(m.id);
});

describe('sketchbook', () => {
  it('saves and loads a sketch exactly', async () => {
    let s = make('Round trip', 1000);
    const melody = s.tracks[1];
    if (!melody) throw new Error('default sketch has a melody track');
    s = ops.addNotes(s, melody.id, [createNote({ pitch: 64, start: 0, duration: 480 })]);
    await sketchbook.save(s);
    expect(await sketchbook.load(s.id)).toEqual(s);
  });

  it('lists newest edit first, with the fields the list shows', async () => {
    const a = make('Old', 1000);
    const b = make('New', 3000);
    const c = make('Middle', 2000);
    await Promise.all([a, b, c].map((s) => sketchbook.save(s)));
    const list = await sketchbook.list();
    expect(list.map((m) => m.name)).toEqual(['New', 'Middle', 'Old']);
    expect(list[0]).toEqual({ id: b.id, name: 'New', updatedAt: 3000, bpm: b.bpm, key: b.key });
  });

  it('load returns null for a missing id', async () => {
    expect(await sketchbook.load('nope')).toBeNull();
  });

  it('remove deletes the sketch and forgets it as last opened', async () => {
    const s = make('Gone', 1);
    await sketchbook.save(s);
    await sketchbook.setLastOpened(s.id);
    expect(await sketchbook.lastOpenedId()).toBe(s.id);
    await sketchbook.remove(s.id);
    expect(await sketchbook.load(s.id)).toBeNull();
    expect(await sketchbook.lastOpenedId()).toBeNull();
  });

  it('remembers the last-opened sketch', async () => {
    expect(await sketchbook.lastOpenedId()).toBeNull();
    await sketchbook.setLastOpened('abc');
    expect(await sketchbook.lastOpenedId()).toBe('abc');
  });
});
