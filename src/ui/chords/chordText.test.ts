import { describe, expect, it } from 'vitest';
import { appendChord, removeChord, replaceChord } from './chordText';
import { inKeyChords } from './inKey';

/** The [from, to) range of the nth occurrence of `token`. */
function at(text: string, token: string, nth = 0): [number, number] {
  let from = -1;
  for (let i = 0; i <= nth; i++) from = text.indexOf(token, from + 1);
  return [from, from + token.length];
}

describe('appendChord', () => {
  it('starts an empty text', () => {
    expect(appendChord('', 'C')).toBe('C');
    expect(appendChord('  \n', 'C')).toBe('C');
  });
  it('adds a bar in free mode', () => {
    expect(appendChord('C Am', 'F')).toBe('C Am F');
    expect(appendChord('C Am ', 'F')).toBe('C Am F');
  });
  it('adds a bar in bar mode, closed or open', () => {
    expect(appendChord('| C | Am |', 'F')).toBe('| C | Am | F |');
    expect(appendChord('| C | Am', 'F')).toBe('| C | Am | F |');
    expect(appendChord('C | Am F', 'G')).toBe('C | Am F | G |');
  });
  it('does not hide the chord in a trailing comment', () => {
    expect(appendChord('C // verse', 'F')).toBe('C // verse\nF');
    expect(appendChord('// idea\n', 'C')).toBe('// idea\nC');
  });
  it('treats a | inside a comment as free mode', () => {
    expect(appendChord('C // a | b\n', 'F')).toBe('C // a | b\nF');
  });
});

describe('replaceChord', () => {
  it('swaps a middle chord and leaves everything else alone', () => {
    const text = '| C |  Am   F | G |';
    expect(replaceChord(text, at(text, 'Am'), 'Dm7')).toBe('| C |  Dm7   F | G |');
  });
  it('keeps the holds that follow it', () => {
    expect(replaceChord('C - - F', at('C - - F', 'C'), 'Cmaj7')).toBe('Cmaj7 - - F');
  });
  it('replaces next to an invalid token without touching it', () => {
    const text = 'Xyz C Qq';
    expect(replaceChord(text, at(text, 'C'), 'Em')).toBe('Xyz Em Qq');
  });
});

describe('removeChord', () => {
  it('removes a chord in free mode (first, middle, last, only)', () => {
    expect(removeChord('C Am F G', at('C Am F G', 'C'))).toBe('Am F G');
    expect(removeChord('C Am F G', at('C Am F G', 'F'))).toBe('C Am G');
    expect(removeChord('C Am F G', at('C Am F G', 'G'))).toBe('C Am F');
    expect(removeChord('C', [0, 1])).toBe('');
  });
  it('drops the bar it empties in bar mode', () => {
    const text = '| C | Am | F |';
    expect(removeChord(text, at(text, 'C'))).toBe('| Am | F |');
    expect(removeChord(text, at(text, 'Am'))).toBe('| C | F |');
    expect(removeChord(text, at(text, 'F'))).toBe('| C | Am |');
  });
  it('keeps the other chords of a shared bar', () => {
    const text = '| C | Am F | G |';
    expect(removeChord(text, at(text, 'F'))).toBe('| C | Am | G |');
  });
  it('clears a text that only had that chord', () => {
    expect(removeChord('| C |', at('| C |', 'C'))).toBe('');
  });
  it('takes the holds that lengthened it, even across a bar line', () => {
    expect(removeChord('C - - F', [0, 1])).toBe('F');
    const text = '| C - | - G |';
    expect(removeChord(text, at(text, 'C'))).toBe('| G |');
  });
  it('leaves comments and line breaks alone', () => {
    const text = 'C // verse\nF';
    expect(removeChord(text, at(text, 'C'))).toBe('// verse\nF');
  });
  it('does not touch invalid tokens', () => {
    const text = 'Xyz C Qq';
    expect(removeChord(text, at(text, 'C'))).toBe('Xyz Qq');
  });
});

describe('inKeyChords', () => {
  it('lists the diatonic triads as letters', () => {
    expect(inKeyChords({ tonic: 0, mode: 'major' })).toEqual([
      'C',
      'Dm',
      'Em',
      'F',
      'G',
      'Am',
      'Bdim',
    ]);
    expect(inKeyChords({ tonic: 9, mode: 'minor' })).toEqual([
      'Am',
      'Bdim',
      'C',
      'Dm',
      'Em',
      'F',
      'G',
    ]);
  });
  it('rows differ per key (the text itself is covered by the e2e key-change test)', () => {
    expect(inKeyChords({ tonic: 7, mode: 'major' })).not.toEqual(
      inKeyChords({ tonic: 0, mode: 'major' }),
    );
  });
});
