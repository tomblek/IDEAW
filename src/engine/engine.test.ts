import { describe, expect, it, vi } from 'vitest';
import {
  createChordTrack,
  createDefaultSketch,
  createNote,
  createNoteTrack,
  loopTicks,
  ops,
  PPQ,
} from '@/model';
import { buildSchedule, createFakeEngine } from './index';

describe('buildSchedule', () => {
  it('plays the default sketch: the C Am F G chords and nothing else', () => {
    const notes = buildSchedule(createDefaultSketch());
    expect(notes.length).toBeGreaterThan(0);
    expect(new Set(notes.map((n) => n.trackId)).size).toBe(1);
    expect(notes.every((n, i) => i === 0 || (notes[i - 1]?.start ?? 0) <= n.start)).toBe(true);
  });
  it('clips notes to the loop and drops notes past it', () => {
    const base = createDefaultSketch();
    const mel = createNoteTrack({
      notes: [
        createNote({ pitch: 60, start: 0, duration: 480 }),
        createNote({ pitch: 62, start: loopTicks(base) - 100, duration: 480 }),
        createNote({ pitch: 64, start: loopTicks(base), duration: 480 }),
      ],
    });
    const s = { ...base, tracks: [mel] };
    expect(buildSchedule(s).map((n) => [n.pitch, n.duration])).toEqual([
      [60, 480],
      [62, 100],
    ]);
  });
  it('applies mute and solo', () => {
    const chord = createChordTrack({ text: 'C' });
    const mel = createNoteTrack({ notes: [createNote({ pitch: 72, start: 0, duration: PPQ })] });
    const base = { ...createDefaultSketch(), tracks: [chord, mel] };
    const tracksIn = (s: typeof base) => new Set(buildSchedule(s).map((n) => n.trackId));
    expect(tracksIn(base)).toEqual(new Set([chord.id, mel.id]));
    expect(tracksIn(ops.updateTrack(base, chord.id, { muted: true }))).toEqual(new Set([mel.id]));
    expect(tracksIn(ops.updateTrack(base, mel.id, { solo: true }))).toEqual(new Set([mel.id]));
    expect(
      tracksIn(
        ops.updateTrack(ops.updateTrack(base, mel.id, { solo: true }), mel.id, { muted: true }),
      ),
    ).toEqual(new Set([mel.id]));
  });
});

describe('buildSchedule edge cases', () => {
  const withNotes = (notes: Parameters<typeof createNote>[0][]) => {
    const t = createNoteTrack({ notes: notes.map((n) => createNote(n)) });
    return { sketch: { ...createDefaultSketch(), tracks: [t] }, track: t };
  };
  it('drops notes that are too short to hear once clipped', () => {
    const { sketch } = withNotes([
      { pitch: 60, start: loopTicks(createDefaultSketch()) - 1, duration: 480 },
      { pitch: 62, start: 0, duration: 1 },
    ]);
    expect(buildSchedule(sketch)).toEqual([]);
  });
  it('drops negative starts and clamps velocity', () => {
    const { sketch } = withNotes([
      { pitch: 60, start: -10, duration: 480 },
      { pitch: 62, start: 0, duration: 480, velocity: 300 },
      { pitch: 64, start: 480, duration: 480, velocity: 0 },
    ]);
    expect(buildSchedule(sketch).map((n) => [n.pitch, n.velocity])).toEqual([
      [62, 127],
      [64, 1],
    ]);
  });
  it('is sorted by time, then pitch, then track order', () => {
    const a = createNoteTrack({ notes: [createNote({ pitch: 64, start: 0, duration: 480 })] });
    const b = createNoteTrack({
      notes: [
        createNote({ pitch: 64, start: 0, duration: 480 }),
        createNote({ pitch: 60, start: 0, duration: 480 }),
      ],
    });
    const out = buildSchedule({ ...createDefaultSketch(), tracks: [a, b] });
    expect(out.map((n) => [n.pitch, n.trackId])).toEqual([
      [60, b.id],
      [64, a.id],
      [64, b.id],
    ]);
  });
  it('plays nothing for an empty or all-muted sketch', () => {
    const { sketch, track } = withNotes([{ pitch: 60, start: 0, duration: 480 }]);
    expect(buildSchedule({ ...sketch, tracks: [{ ...track, muted: true }] })).toEqual([]);
    expect(buildSchedule({ ...sketch, tracks: [] })).toEqual([]);
  });
  it('is pure: the same sketch gives equal output and does not mutate the input', () => {
    const { sketch } = withNotes([{ pitch: 60, start: 0, duration: 480 }]);
    const frozen = structuredClone(sketch);
    expect(buildSchedule(sketch)).toEqual(buildSchedule(sketch));
    expect(sketch).toEqual(frozen);
  });
  it('respects tempo-independence: ticks do not change with bpm or meter-free edits', () => {
    const { sketch } = withNotes([{ pitch: 60, start: 480, duration: 480 }]);
    expect(buildSchedule({ ...sketch, bpm: 60 })).toEqual(buildSchedule({ ...sketch, bpm: 200 }));
  });
  it('shortens the loop: a note beyond a shorter loop disappears', () => {
    const { sketch } = withNotes([{ pitch: 60, start: 4 * 480 * 2, duration: 480 }]);
    expect(buildSchedule({ ...sketch, lengthBars: 4 })).toHaveLength(1);
    expect(buildSchedule({ ...sketch, lengthBars: 1 })).toHaveLength(0);
  });
});

describe('fake engine', () => {
  it('starts locked and only plays after unlock', async () => {
    const e = createFakeEngine();
    expect(e.getState()).toBe('locked');
    e.play();
    expect(e.getState()).toBe('locked');
    await e.unlock();
    expect(e.getState()).toBe('stopped');
    e.play();
    expect(e.getState()).toBe('playing');
    e.stop();
    expect(e.getState()).toBe('stopped');
  });
  it('notifies state listeners until they unsubscribe', async () => {
    const e = createFakeEngine();
    const cb = vi.fn();
    const off = e.onStateChange(cb);
    await e.unlock();
    e.play();
    off();
    e.stop();
    expect(cb.mock.calls.map((c) => c[0])).toEqual(['stopped', 'playing']);
  });
  it('records calls for assertions', async () => {
    const e = createFakeEngine();
    await e.unlock();
    e.setMetronome(true);
    e.previewNote('t1', 60, 120);
    expect(e.calls.map((c) => c[0])).toEqual(['unlock', 'setMetronome', 'previewNote']);
    expect(e.calls[2]?.[1]).toEqual(['t1', 60, 120]);
  });
});
