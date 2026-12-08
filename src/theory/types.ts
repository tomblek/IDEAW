// CONTRACT (docs/ARCHITECTURE.md §4.2). Behavior is specified in docs/specs/chord-text.md.
import type { PitchClass, Tick } from '@/model';

export interface ChordEvent {
  symbol: string;
  root: PitchClass;
  bass: PitchClass | null;
  pitchClasses: PitchClass[];
  start: Tick;
  duration: Tick;
  /** Character range [from, to) of the token in the chord text, for error underlines. */
  src: [number, number];
}

export interface ParseError {
  message: string;
  src: [number, number];
}

export interface Progression {
  events: ChordEvent[];
  bars: number;
  errors: ParseError[];
}
