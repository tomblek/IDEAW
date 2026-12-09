import { describe, expect, it } from 'vitest';
import { PPQ } from '@/model';
import { harmonizeMelody, harmonyCandidates, seededRandom } from './harmonize';
import { parseProgression } from './parser';

const C_MAJOR = { tonic: 0, mode: 'major' } as const;
const A_MINOR = { tonic: 9, mode: 'minor' } as const;
const BAR = 4 * PPQ;

/** Whole notes, one per bar, from MIDI pitches; `null` leaves the bar silent. */
const wholeNotes = (pitches: Array<number | null>) =>
  pitches.flatMap((p, i) => (p === null ? [] : [{ pitch: p, start: i * BAR, duration: BAR }]));

/** Quarter notes in order, from the start. */
const quarters = (pitches: number[]) =>
  pitches.map((pitch, i) => ({ pitch, start: i * PPQ, duration: PPQ }));

describe('harmonyCandidates', () => {
  it('has the diatonic triads and 7ths, and they all parse', () => {
    const symbols = harmonyCandidates(C_MAJOR).map((c) => c.symbol);
    for (const s of [
      'C',
      'Dm',
      'Em',
      'F',
      'G',
      'Am',
      'Bdim',
      'Cmaj7',
      'Dm7',
      'G7',
      'Bm7b5',
      'Fm',
      'A#',
      'D7',
      'E7',
    ])
      expect(symbols).toContain(s);
    for (const key of [C_MAJOR, A_MINOR, { tonic: 6, mode: 'major' } as const]) {
      for (const c of harmonyCandidates(key)) {
        const { events, errors } = parseProgression(c.symbol, { beatsPerBar: 4 });
        expect(errors).toEqual([]);
        expect(new Set(events[0]?.pitchClasses)).toEqual(c.pcs);
      }
    }
  });

  it('offers the major V in a minor key', () => {
    const symbols = harmonyCandidates(A_MINOR).map((c) => c.symbol);
    expect(symbols).toContain('E');
    expect(symbols).toContain('E7');
    expect(symbols).toContain('Am');
  });
});

describe('harmonizeMelody', () => {
  it('fits arpeggiated chord tones exactly (seed 0 is the best fit)', () => {
    // C E G C | A C E A | F A C F | G B D G
    const notes = quarters([60, 64, 67, 72, 69, 72, 76, 69, 65, 69, 72, 65, 67, 71, 74, 67]);
    const bars = harmonizeMelody({ notes, key: C_MAJOR, beatsPerBar: 4, fromBar: 0, toBar: 4 });
    expect(bars).toEqual(['C', 'Am', 'F', 'G']);
  });

  it('starts on the tonic when the melody leaves it open', () => {
    // E alone fits C, Em and Am; the start of the loop prefers the tonic.
    const bars = harmonizeMelody({
      notes: wholeNotes([64]),
      key: C_MAJOR,
      beatsPerBar: 4,
      fromBar: 0,
      toBar: 1,
    });
    expect(bars).toEqual(['C']);
  });

  it('puts every melody note of a whole-note bar inside its chord', () => {
    const pitches = [60, 62, 65, 67, 69, 71, 64, 72];
    const bars = harmonizeMelody({
      notes: wholeNotes(pitches),
      key: C_MAJOR,
      beatsPerBar: 4,
      fromBar: 0,
      toBar: pitches.length,
    });
    bars.forEach((symbol, i) => {
      const { events } = parseProgression(symbol, { beatsPerBar: 4 });
      for (const e of events) expect(e.pitchClasses).toContain((pitches[i] ?? 0) % 12);
    });
  });

  it('uses a chromatic melody note: G# in A minor brings the major V', () => {
    const bars = harmonizeMelody({
      notes: [
        ...quarters([69, 72, 76, 72]),
        ...quarters([68, 71, 64, 68]).map((n) => ({ ...n, start: n.start + BAR })),
      ],
      key: A_MINOR,
      beatsPerBar: 4,
      fromBar: 0,
      toBar: 2,
    });
    expect(bars[0]).toBe('Am');
    expect(['E', 'E7']).toContain(bars[1]);
  });

  it('changes chord halfway through a bar when the melody does', () => {
    // C E | F A over two halves of one bar.
    const notes = [
      { pitch: 60, start: 0, duration: PPQ },
      { pitch: 64, start: PPQ, duration: PPQ },
      { pitch: 65, start: 2 * PPQ, duration: PPQ },
      { pitch: 69, start: 3 * PPQ, duration: PPQ },
    ];
    const bars = harmonizeMelody({ notes, key: C_MAJOR, beatsPerBar: 4, fromBar: 0, toBar: 1 });
    expect(bars).toEqual(['C F']);
  });

  it('writes one chord per bar in 3/4', () => {
    const notes = [
      { pitch: 60, start: 0, duration: 3 * PPQ },
      { pitch: 65, start: 3 * PPQ, duration: 3 * PPQ },
    ];
    const bars = harmonizeMelody({ notes, key: C_MAJOR, beatsPerBar: 3, fromBar: 0, toBar: 2 });
    expect(bars).toHaveLength(2);
    for (const b of bars) expect(b.split(' ')).toHaveLength(1);
  });

  it('only reads the melody inside the bar range', () => {
    // Bar 0 is a C arpeggio, bar 1 is G B D: harmonizing bar 1 alone gives a G chord.
    const notes = [
      ...quarters([60, 64, 67, 72]),
      ...wholeNotes([null, 67]),
      ...wholeNotes([null, 71]),
    ];
    const bars = harmonizeMelody({ notes, key: C_MAJOR, beatsPerBar: 4, fromBar: 1, toBar: 2 });
    expect(bars).toHaveLength(1);
    expect(bars[0]?.startsWith('G')).toBe(true);
  });

  it('is deterministic per seed, and different seeds give different takes', () => {
    const notes = wholeNotes([60, 62, 64, 65, 67, 69, 71, 72]);
    const req = { notes, key: C_MAJOR, beatsPerBar: 4, fromBar: 0, toBar: 8 } as const;
    const takes = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const a = harmonizeMelody({ ...req, seed });
      expect(harmonizeMelody({ ...req, seed })).toEqual(a);
      expect(a).toHaveLength(8);
      takes.add(a.join('|'));
    }
    expect(takes.size).toBeGreaterThan(4);
  });

  it('keeps rerolls fitting: most melody weight lands on chord tones', () => {
    const notes = quarters([60, 64, 67, 64, 65, 69, 72, 69, 67, 71, 74, 71, 60, 64, 67, 72]);
    for (let seed = 1; seed < 20; seed++) {
      const bars = harmonizeMelody({
        notes,
        key: C_MAJOR,
        beatsPerBar: 4,
        fromBar: 0,
        toBar: 4,
        seed,
      });
      const { events } = parseProgression(`| ${bars.join(' | ')} |`, { beatsPerBar: 4 });
      let hits = 0;
      for (const n of notes) {
        const e = events.find((x) => x.start <= n.start && n.start < x.start + x.duration);
        if (e?.pitchClasses.includes(n.pitch % 12)) hits++;
      }
      expect(hits / notes.length).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('gives a chord to silent bars too, and nothing for an empty range', () => {
    const bars = harmonizeMelody({ notes: [], key: C_MAJOR, beatsPerBar: 4, fromBar: 0, toBar: 2 });
    expect(bars).toHaveLength(2);
    expect(
      harmonizeMelody({ notes: [], key: C_MAJOR, beatsPerBar: 4, fromBar: 2, toBar: 2 }),
    ).toEqual([]);
  });
});

describe('seededRandom', () => {
  it('repeats per seed and stays in [0, 1)', () => {
    const a = seededRandom(5);
    const b = seededRandom(5);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
