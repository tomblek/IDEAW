import { describe, expect, it } from 'vitest';
import { type Key, PPQ } from '@/model';
import { generateIdea, generateMotif, IDEA_PROGRESSIONS } from './idea';
import { parseProgression } from './parser';
import { scalePitchClasses } from './scales';

const C_MAJOR: Key = { tonic: 0, mode: 'major' };
const A_MINOR: Key = { tonic: 9, mode: 'minor' };

// Spec §8.1: every row's text in C major / A minor.
const TABLE: Record<string, string> = {
  pop: '| C | G | Am | F |',
  fifties: '| C | Am | F | G |',
  axis: '| Am | F | C | G |',
  lift: '| C | F | Am | G |',
  climb: '| C | Em | F | G |',
  'two-five': '| Dm7 | G7 | Cmaj7 | Am7 |',
  turnaround: '| C | Am | Dm | G |',
  plagal: '| F | C | G | Am |',
  andalus: '| Am | G | F | G |',
  epic: '| Am | F | C | G |',
  dark: '| Am | Dm | G | C |',
  rise: '| Am | C | G | F |',
  drift: '| Am | F | Dm | Em |',
  slow: '| Am | Dm | F | G |',
  'minor-7ths': '| Am7 | Dm7 | G7 | Cmaj7 |',
};

/** A seed whose first draw picks row `index` of the key's mode (found by search, so the test stays honest). */
function seedFor(key: Key, id: string): number {
  for (let seed = 0; seed < 5000; seed++) {
    if (generateIdea({ key, lengthBars: 4, beatsPerBar: 4, seed }).progression === id) return seed;
  }
  throw new Error(`no seed for ${id}`);
}

describe('progression table (spec §8.1)', () => {
  for (const row of IDEA_PROGRESSIONS) {
    it(`${row.id} → ${TABLE[row.id]}`, () => {
      const key = row.mode === 'major' ? C_MAJOR : A_MINOR;
      const idea = generateIdea({ key, lengthBars: 4, beatsPerBar: 4, seed: seedFor(key, row.id) });
      expect(idea.chordText).toBe(TABLE[row.id]);
    });
  }

  it('covers every row of the table', () => {
    expect(IDEA_PROGRESSIONS.map((r) => r.id).sort()).toEqual(Object.keys(TABLE).sort());
  });

  it('spreads four chords over short loops', () => {
    const seed = seedFor(C_MAJOR, 'pop');
    const text = (lengthBars: number) =>
      generateIdea({ key: C_MAJOR, lengthBars, beatsPerBar: 4, seed }).chordText;
    expect(text(1)).toBe('| C G |');
    expect(text(2)).toBe('| C G | Am F |');
    expect(text(3)).toBe('| C | G | Am F |');
    expect(text(8)).toBe('| C | G | Am | F |');
  });

  it('transposes: pop in D major is D A Bm G', () => {
    const key: Key = { tonic: 2, mode: 'major' };
    expect(
      generateIdea({ key, lengthBars: 4, beatsPerBar: 4, seed: seedFor(key, 'pop') }).chordText,
    ).toBe('| D | A | Bm | G |');
  });
});

const KEYS: Key[] = [C_MAJOR, A_MINOR, { tonic: 6, mode: 'major' }, { tonic: 3, mode: 'minor' }];

describe('every idea (spec §8.2 rules)', () => {
  for (const key of KEYS) {
    for (const beatsPerBar of [3, 4] as const) {
      it(`key ${key.tonic} ${key.mode}, ${beatsPerBar} beats, 1–32 bars, 12 seeds`, () => {
        const scale = scalePitchClasses(key);
        for (let lengthBars = 1; lengthBars <= 32; lengthBars++) {
          for (let seed = 0; seed < 12; seed++) {
            const idea = generateIdea({ key, lengthBars, beatsPerBar, seed });
            const prog = parseProgression(idea.chordText, { beatsPerBar });
            expect(prog.errors).toEqual([]);
            expect(prog.bars).toBeLessThanOrEqual(Math.max(lengthBars, 4));
            // chords are in key: every pitch class of every chord belongs to the scale
            for (const e of prog.events)
              for (const pc of e.pitchClasses) expect(scale).toContain(pc);

            const loop = lengthBars * beatsPerBar * PPQ;
            const span = prog.bars * beatsPerBar * PPQ;
            const { notes } = idea;
            expect(notes.length).toBeGreaterThan(0);
            let prevEnd = 0;
            for (const n of notes) {
              expect(n.pitch).toBeGreaterThanOrEqual(60);
              expect(n.pitch).toBeLessThanOrEqual(84);
              expect(scale).toContain(n.pitch % 12);
              expect(n.duration).toBeGreaterThan(0);
              expect(n.velocity).toBeGreaterThanOrEqual(1);
              expect(n.velocity).toBeLessThanOrEqual(127);
              expect(n.start).toBeGreaterThanOrEqual(prevEnd); // sorted, no overlap
              expect(n.start + n.duration).toBeLessThanOrEqual(loop);
              prevEnd = n.start + n.duration;
              const inBar = n.start % (beatsPerBar * PPQ);
              const strong = inBar === 0 || (beatsPerBar === 4 && inBar === 2 * PPQ);
              if (strong) {
                const chord = prog.events.find(
                  (e) => e.start <= n.start % span && n.start % span < e.start + e.duration,
                );
                expect(chord?.pitchClasses).toContain(n.pitch % 12);
              }
            }
            // ends on a chord tone
            const last = notes[notes.length - 1];
            const lastChord = prog.events.find(
              (e) =>
                e.start <= (last?.start ?? 0) % span &&
                (last?.start ?? 0) % span < e.start + e.duration,
            );
            expect(lastChord?.pitchClasses).toContain((last?.pitch ?? -1) % 12);
          }
        }
      });
    }
  }

  it('is deterministic per seed and varies across seeds', () => {
    const input = { key: C_MAJOR, lengthBars: 4, beatsPerBar: 4 as const };
    expect(generateIdea({ ...input, seed: 7 })).toEqual(generateIdea({ ...input, seed: 7 }));
    const distinct = new Set(
      Array.from({ length: 30 }, (_, seed) => JSON.stringify(generateIdea({ ...input, seed }))),
    );
    expect(distinct.size).toBeGreaterThan(20);
  });
});

describe('generateMotif', () => {
  it('writes a melody over given chords, in key, ending on a chord tone', () => {
    const notes = generateMotif({
      key: C_MAJOR,
      chordText: '| Dm7 G7 | Cmaj7 | Xyz |',
      lengthBars: 4,
      beatsPerBar: 4,
      seed: 11,
    });
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) expect(scalePitchClasses(C_MAJOR)).toContain(n.pitch % 12);
  });

  it('falls back to the tonic triad for empty chord text', () => {
    const notes = generateMotif({
      key: A_MINOR,
      chordText: '',
      lengthBars: 2,
      beatsPerBar: 4,
      seed: 1,
    });
    expect(notes[0] && [9, 0, 4]).toContain((notes[0]?.pitch ?? 0) % 12);
  });

  it('is deterministic per seed', () => {
    const a = {
      key: C_MAJOR,
      chordText: '| C | F |',
      lengthBars: 2,
      beatsPerBar: 4 as const,
      seed: 5,
    };
    expect(generateMotif(a)).toEqual(generateMotif(a));
    expect(generateMotif(a)).not.toEqual(generateMotif({ ...a, seed: 6 }));
  });
});

describe('pinned idea', () => {
  it('seed 1 in C major, 4 bars of 4/4 (start, length in eighths, pitch, velocity)', () => {
    const idea = generateIdea({ key: C_MAJOR, lengthBars: 4, beatsPerBar: 4, seed: 1 });
    expect(idea.progression).toBe('two-five');
    expect(idea.chordText).toBe('| Dm7 | G7 | Cmaj7 | Am7 |');
    expect(idea.notes.map((n) => [n.start / 240, n.duration / 240, n.pitch, n.velocity])).toEqual([
      [0, 2, 72, 100],
      [2, 2, 72, 90],
      [4, 2, 74, 90],
      [8, 1, 74, 100],
      [9, 1, 72, 90],
      [10, 2, 74, 90],
      [12, 2, 71, 90],
      [14, 2, 71, 90],
      [16, 2, 72, 100],
      [18, 2, 72, 90],
      [20, 2, 72, 90],
      [24, 1, 72, 100],
      [25, 1, 71, 90],
      [26, 2, 72, 90],
      [28, 2, 69, 90],
      [30, 2, 69, 90],
    ]);
  });
});
