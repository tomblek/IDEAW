import { describe, expect, it } from 'vitest';
import { spliceBars } from './barText';
import { parseProgression } from './parser';

const symbols = (text: string) =>
  parseProgression(text, { beatsPerBar: 4 }).events.map(
    (e) => `${e.symbol}@${e.start}+${e.duration}`,
  );

describe('spliceBars', () => {
  it.each([
    // [text, fromBar, content, loopBars, expected]
    ['| C | Am | F | G |', 1, ['Dm', 'G'], 4, '| C | Dm | G | G |'],
    ['| C | Am | F | G |', 0, ['F G'], 4, '| F G | Am | F | G |'],
    ['|C|Am|F|G|', 3, ['E7'], 4, '|C|Am|F|E7|'],
    ['| C - | Am |  // verse\n| F | G |', 2, ['Dm'], 4, '| C - | Am |  // verse\n| Dm | G |'],
    // Free mode becomes bar mode.
    ['C Am F G', 1, ['Em'], 4, '| C | Em | F | G |'],
    // Past the progression: repeat it to the loop length first, then write.
    ['| C | G |', 2, ['F'], 4, '| C | G | F | G |'],
    ['| C | G |', 6, ['F', 'G'], 8, '| C | G | C | G | C | G | F | G |'],
    ['| C | G', 3, ['Am'], 4, '| C | G | C | Am |'],
    // Empty text: rests before the range.
    ['', 1, ['Am'], 2, '| _ | Am |'],
    ['', 0, ['C', 'G'], 4, '| C | G | _ | _ |'],
  ])('%j at bar %i ← %j', (text, from, content, loop, expected) => {
    expect(spliceBars(text, from, content, loop)).toBe(expected);
  });

  it('appends on a new line after a trailing comment', () => {
    const out = spliceBars('| C | G | // end', 2, ['F'], 3);
    expect(out).toBe('| C | G | // end\nF |');
    expect(symbols(out)).toEqual(['C@0+1920', 'G@1920+1920', 'F@3840+1920']);
  });

  it('keeps the sound of the bars outside the range', () => {
    const text = '| Dm7 G7 | Cmaj7 | % | A7 |';
    const out = spliceBars(text, 3, ['Am'], 4);
    expect(symbols(out).slice(0, 4)).toEqual(symbols(text).slice(0, 4));
    expect(symbols(out).at(-1)).toBe('Am@5760+1920');
  });
});
