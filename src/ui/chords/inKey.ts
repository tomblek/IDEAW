import type { Key } from '@/model';
import { pitchClassName, scalePitchClasses } from '@/theory';

/**
 * The key's seven triads as chord letters (`C Dm Em F G Am Bdim` in C major). Only the picker's
 * convenience row: the key never changes the chord text (D-019).
 */
export function inKeyChords(key: Key): string[] {
  const scale = scalePitchClasses(key);
  return scale.map((root, i) => {
    const third = ((scale[(i + 2) % 7] ?? 0) - root + 12) % 12;
    const fifth = ((scale[(i + 4) % 7] ?? 0) - root + 12) % 12;
    const quality = third === 4 ? '' : fifth === 6 ? 'dim' : 'm';
    return pitchClassName(root) + quality;
  });
}
