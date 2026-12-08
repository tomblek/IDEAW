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
