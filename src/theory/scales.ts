import type { Key, Midi, PitchClass } from '@/model';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10];

/** The seven pitch classes of the key's scale, in scale order starting at the tonic. */
export function scalePitchClasses(key: Key): PitchClass[] {
  const steps = key.mode === 'major' ? MAJOR : NATURAL_MINOR;
  return steps.map((s) => (key.tonic + s) % 12);
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** 1 → "C#". Sharps only; the sketch key is not used to choose spellings. */
export function pitchClassName(pc: PitchClass): string {
  return NAMES[((pc % 12) + 12) % 12] ?? 'C';
}

/** 61 → "C#4" (middle C, 60, is C4). */
export function pitchName(pitch: Midi): string {
  return `${NAMES[((pitch % 12) + 12) % 12]}${Math.floor(pitch / 12) - 1}`;
}
