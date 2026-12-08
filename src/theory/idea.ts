// Random idea (Phase 3): a progression and a short melody in the key. Rule-based, not a harmony engine.
// Pure: the caller passes the random source, so tests are deterministic.
import { type Key, type Note, PPQ, type Tick } from '@/model';
import { scalePitchClasses } from './scales';
import { diatonicTriads } from './suggest';

/** Scale degrees (0 = i/I), one chord per bar; the first bar is the tonic. */
const MAJOR_PROGRESSIONS = [
  [0, 5, 3, 4], // I vi IV V
  [0, 4, 5, 3], // I V vi IV
  [0, 3, 4, 0], // I IV V I
  [5, 3, 0, 4], // vi IV I V
  [0, 5, 1, 4], // I vi ii V
];
const MINOR_PROGRESSIONS = [
  [0, 5, 6, 0], // i VI VII i
  [0, 6, 5, 6], // i VII VI VII
  [0, 3, 6, 0], // i iv VII i
  [0, 5, 3, 6], // i VI iv VII
];
const STEPS = [-2, -1, -1, 1, 1, 2];
const OCTAVE_BASE = 72; // C5: the melody sits in one octave above the middle

export interface IdeaShape {
  lengthBars: number;
  beatsPerBar: 3 | 4;
}

export interface Idea {
  /** Bar form, e.g. "| Am | F | C | G |". */
  chordText: string;
  /** Two notes per bar, on the grid of the sketch; ids are added by the store. */
  notes: Array<Omit<Note, 'id'>>;
}

export function generateIdea(key: Key, shape: IdeaShape, random: () => number = Math.random): Idea {
  const triads = diatonicTriads(key);
  const progressions = key.mode === 'minor' ? MINOR_PROGRESSIONS : MAJOR_PROGRESSIONS;
  const progression = progressions[Math.floor(random() * progressions.length)] ?? [0];
  const bars = Array.from({ length: shape.lengthBars }, (_, bar) => {
    const degree = progression[bar % progression.length] ?? 0;
    return triads[degree] ?? triads[0] ?? 'C';
  });
  const chordText = `| ${bars.join(' | ')} |`;

  // A walk over the scale (degrees 0–9, so up to an octave and a half), starting and ending on the tonic.
  const scale = scalePitchClasses(key);
  const barTicks = shape.beatsPerBar * PPQ;
  const half = barTicks / 2;
  const notes: Array<Omit<Note, 'id'>> = [];
  let degree = 0;
  const total = shape.lengthBars * 2;
  for (let i = 0; i < total; i++) {
    if (i > 0 && i < total - 1) {
      const step = STEPS[Math.floor(random() * STEPS.length)] ?? 1;
      degree = Math.min(9, Math.max(0, degree + step));
    } else {
      degree = 0;
    }
    const pc = scale[degree % 7] ?? 0;
    const pitch = OCTAVE_BASE + pc + 12 * Math.floor(degree / 7);
    const start: Tick = Math.floor(i / 2) * barTicks + (i % 2) * half;
    notes.push({ pitch, start, duration: half, velocity: 100 });
  }
  return { chordText, notes };
}
