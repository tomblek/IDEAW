import type { Key } from '@/model';
import { diatonicTriads } from '@/theory';

/**
 * The key's seven triads as chord letters (`C Dm Em F G Am Bdim` in C major). Only the picker's
 * convenience row: the key never changes the chord text (D-019).
 */
export const inKeyChords = (key: Key): string[] => diatonicTriads(key);
