import { Midi } from '@tonejs/midi';
import { describe, expect, it } from 'vitest';
import { createChordTrack, createDefaultSketch, createNoteTrack, loopTicks, PPQ } from '@/model';
import { renderChordTrack } from '@/theory';
import { GM_PROGRAM, midiFileName, safeFileName, sketchToMidi } from './midi';

const roundTrip = (m: Midi) => new Midi(m.toArray());

describe('MIDI export', () => {
  const base = createDefaultSketch();
  const sketch = {
    ...base,
    name: 'My: idea?',
    bpm: 97,
    beatsPerBar: 3 as const,
    lengthBars: 2,
    tracks: [
      createChordTrack({ name: 'Chords', instrument: 'keys', text: '| C | Am |' }),
      createNoteTrack({
        name: 'Melody',
        instrument: 'lead',
        notes: [
          { id: 'a', pitch: 72, start: 0, duration: 480, velocity: 100 },
          { id: 'b', pitch: 74, start: 960, duration: 240, velocity: 64 },
          { id: 'late', pitch: 60, start: loopTicks(base) * 9, duration: 480, velocity: 100 },
          { id: 'cut', pitch: 76, start: 2 * 3 * PPQ - 240, duration: 960, velocity: 90 },
        ],
      }),
      createNoteTrack({ name: 'Bass', instrument: 'bass' }),
    ],
  };
  const out = roundTrip(sketchToMidi(sketch));

  it('keeps tempo, meter, ppq and one track per sketch track', () => {
    expect(out.header.ppq).toBe(PPQ);
    expect(out.header.tempos[0]?.bpm).toBeCloseTo(97, 1);
    expect(out.header.timeSignatures[0]?.timeSignature).toEqual([3, 4]);
    expect(out.tracks.map((t) => t.name)).toEqual(['Chords', 'Melody', 'Bass']);
    expect(out.tracks.map((t) => t.instrument.number)).toEqual([
      GM_PROGRAM.keys,
      GM_PROGRAM.lead,
      GM_PROGRAM.bass,
    ]);
  });

  it('writes melody notes with exact ticks, dropping notes past the loop and cutting the last', () => {
    const notes = out.tracks[1]?.notes.map((n) => [n.midi, n.ticks, n.durationTicks]);
    expect(notes).toEqual([
      [72, 0, 480],
      [74, 960, 240],
      [76, 2 * 3 * PPQ - 240, 240],
    ]);
    expect(out.tracks[1]?.notes[1]?.velocity).toBeCloseTo(64 / 127, 2);
  });

  it('bakes chord tracks like renderChordTrack does', () => {
    const chords = sketch.tracks[0];
    if (chords?.kind !== 'chords') throw new Error('expected chord track');
    const expected = renderChordTrack(chords, sketch)
      .map((n) => [n.pitch, n.start, n.duration])
      .sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0) || (a[0] ?? 0) - (b[0] ?? 0));
    const got = out.tracks[0]?.notes.map((n) => [n.midi, n.ticks, n.durationTicks]);
    expect(expected.length).toBeGreaterThan(0);
    expect(got).toEqual(expected);
  });

  it('leaves an empty track in place', () => {
    expect(out.tracks[2]?.notes).toHaveLength(0);
  });
});

describe('file names', () => {
  it('replaces characters that are unsafe in file names', () => {
    expect(safeFileName('My: idea?')).toBe('My- idea-');
    expect(safeFileName('  ')).toBe('sketch');
    expect(midiFileName({ name: 'Sketch 12-08 21:14' })).toBe('Sketch 12-08 21-14.mid');
  });
});
