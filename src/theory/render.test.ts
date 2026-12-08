import { describe, expect, it } from 'vitest';
import { createChordTrack, createDefaultSketch, loopTicks, PPQ } from '@/model';
import { renderChordTrack } from './index';

describe('renderChordTrack', () => {
  it('fills the loop with the progression and gives deterministic ids', () => {
    const sketch = createDefaultSketch();
    const track = createChordTrack({ text: 'C Am' });
    const notes = renderChordTrack(track, sketch);
    expect(Math.max(...notes.map((n) => n.start))).toBe(3 * 4 * PPQ); // repeats in bars 3–4
    expect(notes.every((n) => n.start + n.duration <= loopTicks(sketch))).toBe(true);
    expect(notes.map((n) => n.id)).toEqual(notes.map((_, i) => `${track.id}:${i}`));
    expect(renderChordTrack({ ...track }, { ...sketch })).toEqual(notes);
  });

  it('repeats the first pass note for note', () => {
    const sketch = { ...createDefaultSketch(), lengthBars: 4 };
    const notes = renderChordTrack(createChordTrack({ text: 'C Am' }), sketch);
    const span = 2 * 4 * PPQ;
    const first = notes.filter((n) => n.start < span).map((n) => [n.pitch, n.start, n.duration]);
    const second = notes
      .filter((n) => n.start >= span)
      .map((n) => [n.pitch, n.start - span, n.duration]);
    expect(second).toEqual(first);
  });

  it('truncates a progression longer than the loop', () => {
    const sketch = { ...createDefaultSketch(), lengthBars: 2 };
    const notes = renderChordTrack(createChordTrack({ text: 'C Am F G' }), sketch);
    expect(Math.max(...notes.map((n) => n.start + n.duration))).toBe(2 * 4 * PPQ);
    expect(notes.every((n) => n.start < 2 * 4 * PPQ)).toBe(true);
  });

  it('cuts a held chord that crosses the loop end', () => {
    const sketch = { ...createDefaultSketch(), lengthBars: 2 };
    const notes = renderChordTrack(createChordTrack({ text: 'C - - -' }), sketch);
    expect(notes.every((n) => n.duration === 2 * 4 * PPQ)).toBe(true);
  });

  it('renders nothing for empty or all-error text', () => {
    const sketch = createDefaultSketch();
    expect(renderChordTrack(createChordTrack({ text: '' }), sketch)).toEqual([]);
    expect(renderChordTrack(createChordTrack({ text: 'Xyz' }), sketch)).toEqual([]);
  });

  it('follows the voicing and the time signature', () => {
    const base = createDefaultSketch();
    const track = createChordTrack({ text: 'C' });
    const withBass = renderChordTrack(track, base);
    const noBass = renderChordTrack({ ...track, voicing: { ...track.voicing, bass: false } }, base);
    expect(withBass.length).toBe(noBass.length + 4); // one bass note per repeat, 4 bars
    const waltz = renderChordTrack(track, { ...base, beatsPerBar: 3, lengthBars: 1 });
    expect(waltz.every((n) => n.duration === 3 * PPQ)).toBe(true);
  });

  it('is key independent (D-019): same text, same notes in C major, A minor and F# major', () => {
    const base = createDefaultSketch();
    const track = createChordTrack({ text: '| Dm7 G7 | Cmaj7 | % |' });
    const out = (key: typeof base.key) => renderChordTrack(track, { ...base, key });
    const inC = out({ tonic: 0, mode: 'major' });
    expect(inC.length).toBeGreaterThan(0);
    expect(out({ tonic: 9, mode: 'minor' })).toEqual(inC);
    expect(out({ tonic: 6, mode: 'major' })).toEqual(inC);
  });

  it('re-renders when the text changes (memo keyed on the text)', () => {
    const sketch = createDefaultSketch();
    const track = createChordTrack({ text: 'C' });
    const a = renderChordTrack(track, sketch);
    const b = renderChordTrack({ ...track, text: 'F' }, sketch);
    expect(a).not.toEqual(b);
  });
});
