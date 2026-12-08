import { describe, expect, it } from 'vitest';
import {
  createChordTrack,
  createDefaultSketch,
  createNote,
  createNoteTrack,
  defaultSketchName,
  GRID,
  loopTicks,
  migrate,
  type NoteTrack,
  ops,
  PPQ,
  type Sketch,
  snapTick,
  ticksPerBar,
} from './index';

const noteTrack = (s: Sketch, i: number) => s.tracks[i] as NoteTrack;

describe('time', () => {
  it('computes bar and loop lengths', () => {
    const s = createDefaultSketch();
    expect(ticksPerBar(s)).toBe(4 * PPQ);
    expect(loopTicks(s)).toBe(16 * PPQ);
    expect(ticksPerBar({ beatsPerBar: 3 })).toBe(1440);
  });
  it('snaps to the nearest grid line', () => {
    expect(snapTick(100, GRID.e)).toBe(0);
    expect(snapTick(130, GRID.e)).toBe(240);
    expect(snapTick(250, GRID.et)).toBe(320);
    expect(GRID).toEqual({ q: 480, e: 240, s: 120, et: 160 });
  });
});

describe('factories', () => {
  it('builds the default sketch from PRODUCT.md', () => {
    const s = createDefaultSketch(new Date(2026, 11, 8, 21, 14));
    expect(s.name).toBe('Sketch 12-08 21:14');
    expect([s.bpm, s.beatsPerBar, s.lengthBars]).toEqual([100, 4, 4]);
    expect(s.key).toEqual({ tonic: 0, mode: 'major' });
    expect(s.tracks.map((t) => [t.kind, t.name, t.instrument])).toEqual([
      ['chords', 'Chords', 'keys'],
      ['notes', 'Melody', 'pluck'],
      ['notes', 'Bass', 'bass'],
    ]);
    expect(s.tracks[0]).toMatchObject({
      text: 'C Am F G',
      voicing: { octave: 4, bass: true, pattern: 'block' },
    });
    expect(new Set(s.tracks.map((t) => t.id)).size).toBe(3);
  });
  it('pads the name fields', () => {
    expect(defaultSketchName(new Date(2026, 0, 2, 3, 4))).toBe('Sketch 01-02 03:04');
  });
});

describe('ops', () => {
  it('clamps tempo, length and ignores an empty name', () => {
    const s = createDefaultSketch();
    const t = ops.setSketchProps(s, { bpm: 999, lengthBars: 0, name: '  ' });
    expect([t.bpm, t.lengthBars, t.name]).toEqual([240, 1, s.name]);
  });
  it('enforces the track limits (D-017, D-021)', () => {
    let s = createDefaultSketch();
    expect(ops.canAddTrack(s, 'chords')).toBe(false); // already has one
    expect(ops.addTrack(s, createChordTrack())).toBe(s);
    for (let i = s.tracks.length; i < 6; i++) s = ops.addTrack(s, createNoteTrack());
    expect(s.tracks).toHaveLength(6);
    expect(ops.canAddTrack(s, 'notes')).toBe(false);
    expect(ops.addTrack(s, createNoteTrack())).toBe(s);
  });
  it('never removes the last track', () => {
    const s = createDefaultSketch();
    const one = s.tracks.slice(1).reduce((acc, t) => ops.removeTrack(acc, t.id), s);
    expect(one.tracks).toHaveLength(1);
    expect(ops.removeTrack(one, one.tracks[0]?.id ?? '')).toBe(one);
  });
  it('adds, updates and deletes notes without mutating', () => {
    const s0 = createDefaultSketch();
    const mel = noteTrack(s0, 1);
    const n = createNote({ pitch: 72, start: 0, duration: 240 });
    const s1 = ops.addNotes(s0, mel.id, [n]);
    expect(noteTrack(s0, 1).notes).toHaveLength(0);
    expect(noteTrack(s1, 1).notes).toHaveLength(1);
    const s2 = ops.updateNotes(s1, mel.id, [{ id: n.id, pitch: 200, duration: -5 }]);
    expect(noteTrack(s2, 1).notes[0]).toMatchObject({ pitch: 108, duration: 1 });
    const s3 = ops.deleteNotes(s2, mel.id, [n.id]);
    expect(noteTrack(s3, 1).notes).toHaveLength(0);
  });
  it('ignores note ops aimed at a chord track or a missing track', () => {
    const s = createDefaultSketch();
    const chord = s.tracks[0];
    expect(
      ops.addNotes(s, chord?.id ?? '', [createNote({ pitch: 60, start: 0, duration: 10 })]),
    ).toEqual(s);
    expect(ops.deleteNotes(s, 'nope', ['x'])).toBe(s);
  });
  it('sets chord text and updates a track, keeping volume in range', () => {
    const s = createDefaultSketch();
    const chord = s.tracks[0];
    const t = ops.setChordText(s, chord?.id ?? '', '| Dm7 G7 |');
    expect(t.tracks[0]).toMatchObject({ text: '| Dm7 G7 |' });
    const u = ops.updateTrack(t, chord?.id ?? '', {
      volume: 3,
      muted: true,
      voicing: { octave: 3, bass: false, pattern: 'block' },
    });
    expect(u.tracks[0]).toMatchObject({
      volume: 1,
      muted: true,
      voicing: { octave: 3, bass: false },
    });
  });
  it('bakes a chord track into a note track right after it', () => {
    const s = createDefaultSketch();
    const chord = s.tracks[0];
    const baked = createNoteTrack({
      name: 'Chords (baked)',
      notes: [createNote({ pitch: 60, start: 0, duration: 480 })],
    });
    const t = ops.bakeChordTrack(s, chord?.id ?? '', baked);
    expect(t.tracks.map((x) => x.name)).toEqual(['Chords', 'Chords (baked)', 'Melody', 'Bass']);
  });
});

describe('migrate', () => {
  it('round-trips a sketch through JSON', () => {
    const s = createDefaultSketch();
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('rejects things that cannot be a sketch', () => {
    expect(() => migrate(null)).toThrow();
    expect(() => migrate([])).toThrow();
    expect(() => migrate({ schemaVersion: 2, id: 'x' })).toThrow(/schemaVersion/);
    expect(() => migrate({ schemaVersion: 1, id: 'x', tracks: [] })).toThrow(/tracks/);
  });
  it('repairs out-of-range and bad data instead of crashing', () => {
    const s = createDefaultSketch();
    const dirty = {
      ...s,
      bpm: 5000,
      beatsPerBar: 7,
      key: { tonic: 14, mode: 'dorian' },
      tracks: [
        ...s.tracks,
        createChordTrack(), // a second chord track is dropped (D-017)
        { id: 'junk', kind: 'drums' },
      ],
    };
    (dirty.tracks[1] as NoteTrack).notes.push({ id: 'bad' } as never);
    const m = migrate(dirty);
    expect(m.bpm).toBe(240);
    expect(m.beatsPerBar).toBe(4);
    expect(m.key).toEqual({ tonic: 2, mode: 'major' });
    expect(m.tracks).toHaveLength(3);
    expect(noteTrack(m, 1).notes).toHaveLength(0);
  });
});
