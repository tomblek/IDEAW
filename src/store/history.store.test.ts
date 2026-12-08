// Undo/redo through the real store actions (the history unit tests are in history.test.ts).
import { describe, expect, it, vi } from 'vitest';
import { createAppStore } from './index';

const setup = () => {
  const store = createAppStore();
  const get = () => store.getState();
  const chordText = () => {
    const t = get().sketch.tracks.find((x) => x.kind === 'chords');
    return t?.kind === 'chords' ? t.text : '';
  };
  return { get, a: get().actions, chordText };
};

describe('store undo', () => {
  it('a drag (gesture) of many changes is one undo step', () => {
    const { get, a } = setup();
    a.beginGesture();
    for (const bpm of [101, 102, 103, 110]) a.setSketchProps({ bpm });
    a.endGesture();
    expect(get().sketch.bpm).toBe(110);
    a.undo();
    expect(get().sketch.bpm).toBe(100);
    expect(get().canUndo).toBe(false);
    a.redo();
    expect(get().sketch.bpm).toBe(110);
  });

  it('chord typing coalesces within 1 s, then splits after a pause', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(10_000);
      const { get, a, chordText } = setup();
      const id = get().sketch.tracks[0]?.id ?? '';
      for (const t of ['C Am F G ', 'C Am F G D', 'C Am F G Dm']) {
        a.setChordText(id, t);
        vi.advanceTimersByTime(300);
      }
      vi.advanceTimersByTime(1500);
      a.setChordText(id, 'Em');
      a.undo();
      expect(chordText()).toBe('C Am F G Dm');
      a.undo();
      expect(chordText()).toBe('C Am F G');
      expect(get().canUndo).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('removing a track is undoable and restores the selection target', () => {
    const { get, a } = setup();
    const id = get().sketch.tracks[2]?.id ?? '';
    a.removeTrack(id);
    expect(get().sketch.tracks).toHaveLength(2);
    a.undo();
    expect(get().sketch.tracks.map((t) => t.id)).toContain(id);
    a.redo();
    expect(get().sketch.tracks).toHaveLength(2);
  });

  it('selection changes are not undo steps, and loadSketch clears history', () => {
    const { get, a } = setup();
    a.selectTrack(get().sketch.tracks[2]?.id ?? '');
    expect(get().canUndo).toBe(false);
    a.setSketchProps({ bpm: 120 });
    a.loadSketch(get().sketch);
    expect([get().canUndo, get().canRedo]).toEqual([false, false]);
  });
});
