import { describe, expect, it } from 'vitest';
import { createChordTrack, createDefaultSketch, type NoteTrack } from '@/model';
import { createAppStore, createHistory, HISTORY_CAP } from './index';

const setup = () => {
  const store = createAppStore(createDefaultSketch());
  const get = () => store.getState();
  const melody = () => get().sketch.tracks[1] as NoteTrack;
  return { store, get, a: get().actions, melody };
};

describe('history', () => {
  const s = createDefaultSketch();
  it('undoes and redoes in order, and a new change clears redo', () => {
    const h = createHistory();
    const [a, b, c] = [s, { ...s, bpm: 101 }, { ...s, bpm: 102 }];
    h.push(a);
    h.push(b);
    expect(h.undo(c)).toBe(b);
    expect(h.undo(b)).toBe(a);
    expect(h.undo(a)).toBeNull();
    expect(h.redo(a)).toBe(b);
    h.push(b);
    expect(h.canRedo()).toBe(false);
  });
  it('caps at 100 and clears', () => {
    const h = createHistory();
    for (let i = 0; i < HISTORY_CAP + 20; i++) h.push({ ...s, bpm: 40 + (i % 100) });
    let n = 0;
    while (h.undo(s)) n++;
    expect(n).toBe(HISTORY_CAP);
    h.push(s);
    h.clear();
    expect([h.canUndo(), h.canRedo()]).toEqual([false, false]);
  });
});

describe('store', () => {
  it('starts on the default sketch with the Melody track selected', () => {
    const { get } = setup();
    expect(get().selectedTrackId).toBe(get().sketch.tracks[1]?.id);
    expect([get().canUndo, get().canRedo]).toEqual([false, false]);
  });
  it('edits notes, with undo and redo round trips', () => {
    const { get, a, melody } = setup();
    const [id] = a.addNotes(melody().id, [{ pitch: 72, start: 0, duration: 240, velocity: 100 }]);
    expect(melody().notes).toHaveLength(1);
    a.updateNotes(melody().id, [{ id: id ?? '', pitch: 74 }]);
    expect(melody().notes[0]?.pitch).toBe(74);
    a.deleteNotes(melody().id, [id ?? '']);
    expect(melody().notes).toHaveLength(0);
    a.undo();
    expect(melody().notes[0]?.pitch).toBe(74);
    a.undo();
    expect(melody().notes[0]?.pitch).toBe(72);
    a.undo();
    expect(melody().notes).toHaveLength(0);
    expect(get().canUndo).toBe(false);
    a.redo();
    a.redo();
    a.redo();
    expect(melody().notes).toHaveLength(0);
    expect(get().canRedo).toBe(false);
  });
  it('stamps updatedAt on changes but not on selection or view', () => {
    const { get, a } = setup();
    const t0 = get().sketch.updatedAt;
    a.selectTrack(get().sketch.tracks[0]?.id ?? '');
    a.setView({ pxPerBeat: 80 });
    expect(get().sketch.updatedAt).toBe(t0);
    expect(get().canUndo).toBe(false);
    a.setSketchProps({ bpm: 120 });
    expect(get().sketch.updatedAt).toBeGreaterThanOrEqual(t0);
    expect(get().canUndo).toBe(true);
  });
  it('does not record a no-op as an undo step', () => {
    const { get, a } = setup();
    a.deleteNotes('missing', ['x']);
    a.setChordText('missing', 'C');
    expect(get().canUndo).toBe(false);
  });
  it('respects track limits and keeps the selection valid on removal', () => {
    const { get, a } = setup();
    expect(a.addTrack('chords')).toBeNull(); // only one chord track (D-017)
    let id: string | null = null;
    for (let i = get().sketch.tracks.length; i < 6; i++) id = a.addTrack('notes');
    expect(id).not.toBeNull();
    expect(get().selectedTrackId).toBe(id);
    expect(a.addTrack('notes')).toBeNull(); // 6 tracks max (D-021)
    a.removeTrack(id ?? '');
    expect(get().sketch.tracks).toHaveLength(5);
    expect(get().sketch.tracks.some((t) => t.id === get().selectedTrackId)).toBe(true);
    a.undo(); // the removed track comes back
    expect(get().sketch.tracks).toHaveLength(6);
  });
  it('sets chord text and bakes the chord track into notes', () => {
    const { get, a } = setup();
    const chord = get().sketch.tracks[0];
    if (chord?.kind !== 'chords') throw new Error('expected a chord track');
    a.setChordText(chord.id, 'Dm7 G7');
    expect(get().sketch.tracks[0]).toMatchObject({ text: 'Dm7 G7' });
    const id = a.bakeChordTrack(chord.id);
    const baked = get().sketch.tracks.find((t) => t.id === id) as NoteTrack;
    expect(baked.notes.length).toBeGreaterThan(0);
    expect(get().sketch.tracks[0]).toMatchObject({ kind: 'chords', text: 'Dm7 G7' }); // the source is kept
  });
  it('bake refuses a note track and a full sketch', () => {
    const { get, a } = setup();
    expect(a.bakeChordTrack(get().sketch.tracks[1]?.id ?? '')).toBeNull();
    while (a.addTrack('notes')) {} // fill the sketch to the cap
    expect(get().sketch.tracks).toHaveLength(6);
    expect(a.bakeChordTrack(get().sketch.tracks[0]?.id ?? '')).toBeNull();
  });
  it('loadSketch replaces the document and clears history', () => {
    const { get, a } = setup();
    a.setSketchProps({ bpm: 90 });
    const other = { ...createDefaultSketch(), tracks: [createChordTrack()] };
    a.loadSketch(other);
    expect(get().sketch).toBe(other);
    expect(get().canUndo).toBe(false);
    expect(get().selectedTrackId).toBe(other.tracks[0]?.id);
  });
  it('notifies selective subscribers (the engine wiring relies on this)', () => {
    const { store, a } = setup();
    const seen: number[] = [];
    store.subscribe(
      (s) => s.sketch.bpm,
      (bpm) => seen.push(bpm),
    );
    a.setSketchProps({ bpm: 110 });
    a.selectTrack(store.getState().sketch.tracks[0]?.id ?? '');
    expect(seen).toEqual([110]);
  });
});
