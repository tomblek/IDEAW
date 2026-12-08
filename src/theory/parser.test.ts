import { describe, expect, it } from 'vitest';
import { PPQ } from '@/model';
import { parseProgression, placeholders } from './index';

/** `Symbol@startBeat+lengthBeats`, the notation of spec §7. */
function summarize(text: string, beatsPerBar: 3 | 4 = 4) {
  const p = parseProgression(text, { beatsPerBar });
  return {
    events: p.events.map((e) => `${e.symbol}@${e.start / PPQ}+${e.duration / PPQ}`),
    bars: p.bars,
    errors: p.errors.map((e) => `${e.message} @[${e.src}]`),
  };
}

// Spec §7 examples 1–13: the table is the source of these fixtures.
const FIXTURES: Array<{
  n: number;
  text: string;
  beatsPerBar?: 3 | 4;
  events: string[];
  bars: number;
  errors?: string[];
}> = [
  { n: 1, text: 'C Am F G', events: ['C@0+4', 'Am@4+4', 'F@8+4', 'G@12+4'], bars: 4 },
  {
    n: 2,
    text: '| C | Am F | G - - C/E |',
    events: ['C@0+4', 'Am@4+2', 'F@6+2', 'G@8+3', 'C/E@11+1'],
    bars: 3,
  },
  {
    n: 3,
    text: 'Cmaj7 | % | Dm7 G7',
    events: ['Cmaj7@0+4', 'Cmaj7@4+4', 'Dm7@8+2', 'G7@10+2'],
    bars: 3,
  },
  { n: 4, text: '| Am _ | F |', events: ['Am@0+2', 'F@4+4'], bars: 2 },
  { n: 5, text: 'C - - - F', events: ['C@0+16', 'F@16+4'], bars: 5 },
  { n: 6, text: '| C G Am |', beatsPerBar: 3, events: ['C@0+1', 'G@1+1', 'Am@2+1'], bars: 1 },
  {
    n: 7,
    text: 'Xyz C',
    events: ['C@4+4'],
    bars: 2,
    errors: ['Unknown chord "Xyz" @[0,3]'],
  },
  { n: 8, text: 'am7 f c g', events: ['Am7@0+4', 'F@4+4', 'C@8+4', 'G@12+4'], bars: 4 },
  { n: 9, text: 'C // verse\nF', events: ['C@0+4', 'F@4+4'], bars: 2 },
  { n: 10, text: '| C | | G |', events: ['C@0+4', 'G@4+4'], bars: 2 },
  { n: 11, text: '| C - | - G |', events: ['C@0+6', 'G@6+2'], bars: 2 },
  {
    n: 12,
    text: '| % | C |',
    events: ['C@4+4'],
    bars: 2,
    errors: ['"%" needs a previous bar @[2,3]'],
  },
  { n: 13, text: 'I C', events: ['C@4+4'], bars: 2, errors: ['Unknown chord "I" @[0,1]'] },
];

describe('spec §7 examples', () => {
  it.each(FIXTURES)('#$n $text', ({ text, beatsPerBar, events, bars, errors }) => {
    expect(summarize(text, beatsPerBar)).toEqual({ events, bars, errors: errors ?? [] });
  });
});

describe('tokens and timing', () => {
  it('treats | as its own token even without spaces', () => {
    expect(summarize('|C|Am F|').events).toEqual(['C@0+4', 'Am@4+2', 'F@6+2']);
  });
  it('splits a bar evenly, rounding slot starts (3 chords in 4/4)', () => {
    const p = parseProgression('| C F G |', { beatsPerBar: 4 });
    expect(p.events.map((e) => [e.start, e.duration])).toEqual([
      [0, 640],
      [640, 640],
      [1280, 640],
    ]);
  });
  it('accepts every rest spelling', () => {
    expect(summarize('| _ C | NC C | N.C. C |').events).toEqual(['C@2+2', 'C@6+2', 'C@10+2']);
  });
  it('treats a hold at the very start, or after a rest, as a rest', () => {
    expect(summarize('| - C |').events).toEqual(['C@2+2']);
    expect(summarize('| C _ - - |').events).toEqual(['C@0+1']);
  });
  it('holds cross bar lines and `%` repeats the previous bar, including a held-in chord', () => {
    expect(summarize('| C - | - G | %').events).toEqual(['C@0+6', 'G@6+2', 'C@8+2', 'G@10+2']);
  });
  it('lets `%` follow `%` and keeps holding the last copied chord', () => {
    expect(summarize('| C | % | % | - |').events).toEqual(['C@0+4', 'C@4+4', 'C@8+8']);
  });
  it('reports a % that shares its bar, and drops it', () => {
    const r = summarize('| C % |');
    expect(r.events).toEqual(['C@0+2']);
    expect(r.errors).toEqual(['"%" must be alone in its bar @[4,5]']);
  });
  it('caps a bar at 16 slots, reporting the extra tokens', () => {
    const chords = Array.from({ length: 18 }, () => 'C').join(' ');
    const r = summarize(`| ${chords} |`);
    expect(r.events).toHaveLength(16);
    expect(r.errors).toEqual(['Too many chords in one bar (max 16) @[34,37]']);
  });
  it('ignores comment-only bars and blank text', () => {
    expect(summarize('')).toEqual({ events: [], bars: 0, errors: [] });
    expect(summarize('| C | // nothing\n | F |').bars).toBe(2);
  });
  it('never throws and always returns a timeline', () => {
    for (const text of [
      '|',
      '| | |',
      '%',
      '- - -',
      '\u0000\u{1F3B5}',
      'C'.repeat(500),
      '//',
      '/ /',
    ]) {
      expect(() => parseProgression(text, { beatsPerBar: 3 })).not.toThrow();
    }
  });
});

describe('placeholders (`?`, stream H)', () => {
  it('a `?` slot is a rest with no error and is listed by placeholders()', () => {
    const text = 'C ? G // ? not this one';
    const p = parseProgression(text, { beatsPerBar: 4 });
    expect(p.errors).toEqual([]);
    expect(p.events.map((e) => e.symbol)).toEqual(['C', 'G']);
    expect(p.events.map((e) => e.start)).toEqual([0, 2 * 1920]);
    expect(placeholders(text)).toEqual([[2, 3]]);
  });
  it('`?` inside a longer token is not a placeholder', () => {
    expect(placeholders('C? ?')).toEqual([[3, 4]]);
  });
});
