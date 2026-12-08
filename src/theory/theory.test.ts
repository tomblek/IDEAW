import { describe, expect, it } from 'vitest';
import { createChordTrack, createDefaultSketch, loopTicks, PPQ } from '@/model';
import {
  parseProgression,
  pitchClassName,
  pitchName,
  renderChordTrack,
  scalePitchClasses,
  voiceProgression,
} from './index';

describe('scales', () => {
  it('lists scale pitch classes from the tonic', () => {
    expect(scalePitchClasses({ tonic: 0, mode: 'major' })).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(scalePitchClasses({ tonic: 9, mode: 'minor' })).toEqual([9, 11, 0, 2, 4, 5, 7]); // A minor
    expect(scalePitchClasses({ tonic: 10, mode: 'major' })).toEqual([10, 0, 2, 3, 5, 7, 9]); // B♭ major
  });
  it('names pitches', () => {
    expect([60, 61, 21, 108, 71].map(pitchName)).toEqual(['C4', 'C#4', 'A0', 'C8', 'B4']);
    expect([0, 1, 9, 11, 12, -1].map(pitchClassName)).toEqual(['C', 'C#', 'A', 'B', 'C', 'B']);
  });
});

describe('stub progression parser (M0; stream A replaces it)', () => {
  it('fixture 1: C Am F G is four one-bar chords', () => {
    const p = parseProgression('C Am F G', { beatsPerBar: 4 });
    expect(p.bars).toBe(4);
    expect(p.errors).toEqual([]);
    expect(p.events.map((e) => [e.symbol, e.start / PPQ, e.duration / PPQ])).toEqual([
      ['C', 0, 4],
      ['Am', 4, 4],
      ['F', 8, 4],
      ['G', 12, 4],
    ]);
  });
  it('fixture 5: holds extend the previous chord', () => {
    const p = parseProgression('C - - - F', { beatsPerBar: 4 });
    expect(p.events.map((e) => [e.symbol, e.start / PPQ, e.duration / PPQ])).toEqual([
      ['C', 0, 16],
      ['F', 16, 4],
    ]);
    expect(p.bars).toBe(5);
  });
  it('fixture 7: an unknown chord is an error and a rest', () => {
    const p = parseProgression('Xyz C', { beatsPerBar: 4 });
    expect(p.errors).toEqual([{ message: 'Unknown chord "Xyz"', src: [0, 3] }]);
    expect(p.events.map((e) => [e.symbol, e.start / PPQ])).toEqual([['C', 4]]);
  });
  it('fixture 8: lowercase roots work', () => {
    expect(
      parseProgression('am7 f c g', { beatsPerBar: 4 }).events.map((e) => e.pitchClasses),
    ).toEqual([
      [9, 0, 4, 7],
      [5, 9, 0],
      [0, 4, 7],
      [7, 11, 2],
    ]);
  });
  it('fixture 13 (D-019): Roman numerals are not chords', () => {
    const p = parseProgression('I C', { beatsPerBar: 4 });
    expect(p.errors).toEqual([{ message: 'Unknown chord "I"', src: [0, 1] }]);
    expect(p.events.map((e) => e.symbol)).toEqual(['C']);
  });
  it('never throws, whatever the input', () => {
    for (const text of [
      '',
      '   ',
      '|',
      '| | |',
      '%',
      '- - -',
      '\u0000\u{1F3B5}',
      'C'.repeat(500),
    ]) {
      expect(() => parseProgression(text, { beatsPerBar: 3 })).not.toThrow();
    }
  });
});

describe('stub voicing and rendering', () => {
  it('stacks root-position triads in octave 4', () => {
    const p = parseProgression('C Am', { beatsPerBar: 4 });
    const notes = voiceProgression(p.events, { octave: 4, bass: false, pattern: 'block' });
    expect(notes.map((n) => n.pitch)).toEqual([60, 64, 67, 69, 72, 76]); // C E G, A C E
  });
  it('fills the loop with the progression and gives deterministic ids', () => {
    const sketch = createDefaultSketch();
    const track = createChordTrack({ text: 'C Am' });
    const notes = renderChordTrack(track, sketch);
    expect(Math.max(...notes.map((n) => n.start))).toBeGreaterThanOrEqual(2 * 4 * PPQ); // repeats in bars 3–4
    expect(notes.every((n) => n.start + n.duration <= loopTicks(sketch))).toBe(true);
    expect(renderChordTrack(track, sketch)).toEqual(notes);
    expect(notes[0]?.id).toBe(`${track.id}:0`);
  });
  it('truncates a progression longer than the loop', () => {
    const sketch = { ...createDefaultSketch(), lengthBars: 2 };
    const notes = renderChordTrack(createChordTrack({ text: 'C Am F G' }), sketch);
    expect(Math.max(...notes.map((n) => n.start + n.duration))).toBe(2 * 4 * PPQ);
  });
  it('is key independent (D-019)', () => {
    const base = createDefaultSketch();
    const track = base.tracks[0];
    if (track?.kind !== 'chords') throw new Error('expected a chord track');
    const out = (key: typeof base.key) => renderChordTrack(track, { ...base, key });
    expect(out({ tonic: 9, mode: 'minor' })).toEqual(out({ tonic: 0, mode: 'major' }));
    expect(out({ tonic: 6, mode: 'major' })).toEqual(out({ tonic: 0, mode: 'major' }));
  });
});
