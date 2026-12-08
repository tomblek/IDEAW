import { describe, expect, it } from 'vitest';
import { parseChordSymbol } from './chordSymbol';

const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const spell = (t: string) =>
  parseChordSymbol(t)
    ?.pitchClasses.map((pc) => names[pc])
    .join(' ');

describe('chord symbols (spec §3)', () => {
  it.each([
    ['C', 'C E G'],
    ['Am', 'A C E'],
    ['am7', 'A C E G'],
    ['Cmaj7', 'C E G B'],
    ['CM7', 'C E G B'],
    ['CΔ', 'C E G B'],
    ['Cm7b5', 'C D# F# A#'],
    ['Cø', 'C D# F# A#'],
    ['C°7', 'C D# F# A'],
    ['C7sus4', 'C F G A#'],
    ['C5', 'C G'],
    ['Csus', 'C F G'],
    ['Csus2', 'C D G'],
    ['Caug', 'C E G#'],
    ['C+', 'C E G#'],
    ['C-7', 'C D# G A#'],
    ['C-', 'C D# G'],
    ['Cmin', 'C D# G'],
    ['C6', 'C E G A'],
    ['Cm6', 'C D# G A'],
    ['C69', 'C E G A D'],
    ['Cadd9', 'C E G D'],
    ['Cmadd9', 'C D# G D'],
    ['C9', 'C E G A# D'],
    ['Cm11', 'C D# G A# D F'],
    ['C13', 'C E G A# D A'],
    ['C7b9', 'C E G A# C#'],
    ['C7#9', 'C E G A# D#'],
    ['C7alt', 'C E G# A# D#'],
    ['Bb', 'A# D F'],
    ['E♭m', 'D# F# A#'],
    ['f#m7', 'F# A C# E'],
  ])('%s → %s', (symbol, notes) => {
    expect(spell(symbol)).toBe(notes);
  });

  it('keeps the spelling you typed and normalizes root letters', () => {
    expect(parseChordSymbol('c#m7')?.symbol).toBe('C#m7');
    expect(parseChordSymbol('Dbm')?.symbol).toBe('Dbm');
    expect(parseChordSymbol('Dbm')?.pitchClasses).toEqual(parseChordSymbol('C#m')?.pitchClasses);
    expect(parseChordSymbol('E♭')?.symbol).toBe('Eb');
  });

  it('reads slash basses', () => {
    expect(parseChordSymbol('C/E')).toMatchObject({ symbol: 'C/E', root: 0, bass: 4 });
    expect(parseChordSymbol('Am7/g')).toMatchObject({ symbol: 'Am7/G', bass: 7 });
    expect(parseChordSymbol('C/D')?.pitchClasses).toEqual([0, 4, 7]); // bass is not a chord tone here
  });

  it('quality letters are case-sensitive', () => {
    expect(spell('CM7')).not.toBe(spell('Cm7'));
  });

  it.each(['Xyz', 'I', 'vi', 'bVII', 'Cxyz', 'C/X', 'C/', 'H', '', 'C7(', 'Cmaj'.concat('x')])(
    'rejects %j',
    (t) => {
      expect(parseChordSymbol(t)).toBeNull();
    },
  );
});
