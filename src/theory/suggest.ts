// Small, rule-based chord suggestions (stream H). Not a harmony engine: three safe next chords per scale degree.
import type { Key } from '@/model';
import { pitchClassName, scalePitchClasses } from './scales';
import type { ChordEvent } from './types';

/** The key's seven triads as chord letters (`C Dm Em F G Am Bdim` in C major). */
export function diatonicTriads(key: Key): string[] {
  const scale = scalePitchClasses(key);
  return scale.map((root, i) => {
    const third = ((scale[(i + 2) % 7] ?? 0) - root + 12) % 12;
    const fifth = ((scale[(i + 4) % 7] ?? 0) - root + 12) % 12;
    const quality = third === 4 ? '' : fifth === 6 ? 'dim' : 'm';
    return pitchClassName(root) + quality;
  });
}

/** Next scale degrees (0 = tonic) by the previous chord's degree, most common first. */
export const AFTER_MAJOR: number[][] = [
  [3, 4, 5], // I → IV V vi
  [4, 3, 0], // ii → V IV I
  [5, 3, 1], // iii → vi IV ii
  [4, 0, 1], // IV → V I ii
  [0, 5, 3], // V → I vi IV
  [3, 1, 4], // vi → IV ii V
  [0, 5, 2], // vii° → I vi iii
];
export const AFTER_MINOR: number[][] = [
  [5, 6, 3], // i → VI VII iv
  [4, 0, 3], // ii° → v i iv
  [5, 3, 6], // III → VI iv VII
  [6, 0, 4], // iv → VII i v
  [0, 5, 3], // v → i VI iv
  [6, 2, 3], // VI → VII III iv
  [2, 0, 5], // VII → III i VI
];
const START = [0, 5, 3]; // i/I, VI/vi, iv/IV

/**
 * Three common next chords in the key, after `prev` (null at the start). Only the previous chord's root
 * matters; a root outside the scale gets the start list. The key picks the answers, never the parsing (D-019).
 */
export function suggestNext(prev: ChordEvent | null, key: Key): string[] {
  const triads = diatonicTriads(key);
  const degree = prev ? scalePitchClasses(key).indexOf(prev.root) : -1;
  const table = key.mode === 'major' ? AFTER_MAJOR : AFTER_MINOR;
  const next = (degree >= 0 ? table[degree] : undefined) ?? START;
  return next.map((d) => triads[d] ?? '');
}
