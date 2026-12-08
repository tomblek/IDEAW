import { describe, expect, it } from 'vitest';
import { PPQ } from '@/model';
import { generateIdea } from './idea';
import { scalePitchClasses } from './scales';

const C_MAJOR = { tonic: 0, mode: 'major' } as const;
const A_MINOR = { tonic: 9, mode: 'minor' } as const;
const fixed = (v: number) => () => v;

describe('generateIdea', () => {
  it('writes one chord per bar from a diatonic progression', () => {
    // random 0.7 picks index 3 of five: vi IV I V
    const idea = generateIdea(C_MAJOR, { lengthBars: 4, beatsPerBar: 4 }, fixed(0.7));
    expect(idea.chordText).toBe('| Am | F | C | G |');
  });

  it('repeats the progression to fill a longer loop', () => {
    const idea = generateIdea(C_MAJOR, { lengthBars: 8, beatsPerBar: 4 }, fixed(0.7));
    expect(idea.chordText).toBe('| Am | F | C | G | Am | F | C | G |');
  });

  it('uses minor-key progressions in a minor key', () => {
    const idea = generateIdea(A_MINOR, { lengthBars: 4, beatsPerBar: 4 }, fixed(0));
    expect(idea.chordText.startsWith('| Am |')).toBe(true);
  });

  it('puts two notes per bar, inside the bar, all in the key, starting and ending on the tonic', () => {
    for (const seed of [0, 0.2, 0.5, 0.9]) {
      let s = seed;
      const rnd = () => (s = (s * 7.31 + 0.13) % 1);
      for (const key of [C_MAJOR, A_MINOR, { tonic: 2, mode: 'major' } as const]) {
        const shape = { lengthBars: 4, beatsPerBar: 3 } as const;
        const { notes } = generateIdea(key, shape, rnd);
        const end = shape.lengthBars * shape.beatsPerBar * PPQ;
        expect(notes).toHaveLength(shape.lengthBars * 2);
        const pcs = new Set(scalePitchClasses(key));
        for (const n of notes) {
          expect(pcs.has(n.pitch % 12)).toBe(true);
          expect(n.start).toBeGreaterThanOrEqual(0);
          expect(n.start + n.duration).toBeLessThanOrEqual(end);
          expect(n.duration).toBeGreaterThan(0);
        }
        const first = notes[0];
        const last = notes.at(-1);
        expect((first?.pitch ?? -1) % 12).toBe(key.tonic);
        expect((last?.pitch ?? -1) % 12).toBe(key.tonic);
      }
    }
  });
});
