import { describe, expect, it } from 'vitest';
import { createDefaultSketch } from '@/model';
import { COALESCE_MS, createHistory, HISTORY_CAP } from './history';

const base = createDefaultSketch();
const at = (n: number) => ({ ...base, bpm: 40 + n });
const clock = () => {
  let t = 1000;
  return {
    now: () => t,
    tick: (ms: number) => {
      t += ms;
    },
  };
};

describe('history', () => {
  it('undoes and redoes in order, and a new change clears redo', () => {
    const h = createHistory();
    h.push(at(0));
    h.push(at(1));
    expect(h.undo(at(2))).toEqual(at(1));
    expect(h.undo(at(1))).toEqual(at(0));
    expect(h.undo(at(0))).toBeNull();
    expect(h.canRedo()).toBe(true);
    expect(h.redo(at(0))).toEqual(at(1));
    h.push(at(1));
    expect(h.canRedo()).toBe(false);
  });

  it('caps at 100 steps, dropping the oldest', () => {
    const h = createHistory();
    for (let i = 0; i < HISTORY_CAP + 20; i++) h.push(at(i));
    let n = 0;
    let last = at(0);
    for (let s = h.undo(base); s; s = h.undo(s)) {
      n++;
      last = s;
    }
    expect(n).toBe(HISTORY_CAP);
    expect(last).toEqual(at(20));
  });

  it('clear empties both stacks', () => {
    const h = createHistory();
    h.push(at(0));
    h.undo(at(1));
    h.clear();
    expect([h.canUndo(), h.canRedo()]).toEqual([false, false]);
  });

  describe('gestures', () => {
    it('records only the first push inside a gesture', () => {
      const h = createHistory();
      h.beginGesture();
      h.push(at(0));
      h.push(at(1));
      h.push(at(2));
      h.endGesture();
      expect(h.undo(at(3))).toEqual(at(0));
      expect(h.canUndo()).toBe(false);
    });
    it('an empty gesture records nothing, and pushes after it record again', () => {
      const h = createHistory();
      h.beginGesture();
      h.endGesture();
      expect(h.canUndo()).toBe(false);
      h.push(at(0));
      h.push(at(1));
      expect(h.undo(at(2))).toEqual(at(1));
      expect(h.undo(at(1))).toEqual(at(0));
    });
    it('a gesture clears redo', () => {
      const h = createHistory();
      h.push(at(0));
      h.undo(at(1));
      h.beginGesture();
      h.push(at(0));
      h.endGesture();
      expect(h.canRedo()).toBe(false);
    });
    it('undo during a gesture ends it', () => {
      const h = createHistory();
      h.push(at(0));
      h.beginGesture();
      h.push(at(1));
      h.undo(at(2));
      h.push(at(5));
      h.push(at(6));
      expect(h.undo(at(7))).toEqual(at(6));
    });
  });

  describe('coalescing', () => {
    it('merges same-key pushes within 1 s, measured from the previous edit', () => {
      const c = clock();
      const h = createHistory(HISTORY_CAP, c.now);
      h.push(at(0), { coalesce: 'chords:a' });
      c.tick(COALESCE_MS - 1);
      h.push(at(1), { coalesce: 'chords:a' });
      c.tick(COALESCE_MS - 1); // still < 1 s after the last edit, though > 1 s after the first
      h.push(at(2), { coalesce: 'chords:a' });
      expect(h.undo(at(3))).toEqual(at(0));
      expect(h.canUndo()).toBe(false);
    });
    it('starts a new step after a pause of 1 s', () => {
      const c = clock();
      const h = createHistory(HISTORY_CAP, c.now);
      h.push(at(0), { coalesce: 'chords:a' });
      c.tick(COALESCE_MS);
      h.push(at(1), { coalesce: 'chords:a' });
      expect(h.undo(at(2))).toEqual(at(1));
      expect(h.undo(at(1))).toEqual(at(0));
    });
    it('does not merge across tracks or with other edits', () => {
      const c = clock();
      const h = createHistory(HISTORY_CAP, c.now);
      h.push(at(0), { coalesce: 'chords:a' });
      h.push(at(1), { coalesce: 'chords:b' });
      h.push(at(2)); // a plain edit
      h.push(at(3), { coalesce: 'chords:b' });
      let n = 0;
      for (let s = h.undo(at(9)); s; s = h.undo(s)) n++;
      expect(n).toBe(4);
    });
    it('a merged push still clears redo, and undo/redo end a run', () => {
      const c = clock();
      const h = createHistory(HISTORY_CAP, c.now);
      h.push(at(0), { coalesce: 'k' });
      h.undo(at(1));
      expect(h.canRedo()).toBe(true);
      h.push(at(0), { coalesce: 'k' });
      expect(h.canRedo()).toBe(false);
      h.undo(at(1));
      h.push(at(0), { coalesce: 'k' }); // right after an undo: a new step, not merged into nothing
      expect(h.canUndo()).toBe(true);
    });
    it('is ignored inside a gesture (the gesture wins)', () => {
      const h = createHistory();
      h.beginGesture();
      h.push(at(0), { coalesce: 'k' });
      h.push(at(1), { coalesce: 'k' });
      h.endGesture();
      expect(h.undo(at(2))).toEqual(at(0));
      expect(h.canUndo()).toBe(false);
    });
  });
});
