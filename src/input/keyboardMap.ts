// Computer keyboard as a piano: home row = white keys, the row above = black keys (docs/PLAN.md stream G).
// Matched on KeyboardEvent.code so the layout (AZERTY, Dvorak) doesn't move the keys.
import { LIMITS, type Midi } from '@/model';

/** Semitones above C of the current octave. */
export const KEY_SEMITONES: Readonly<Record<string, number>> = {
  KeyA: 0, // C
  KeyW: 1,
  KeyS: 2, // D
  KeyE: 3,
  KeyD: 4, // E
  KeyF: 5, // F
  KeyT: 6,
  KeyG: 7, // G
  KeyY: 8,
  KeyH: 9, // A
  KeyU: 10,
  KeyJ: 11, // B
  KeyK: 12, // C an octave up
};

export const OCTAVE_DOWN = 'KeyZ';
export const OCTAVE_UP = 'KeyX';
export const DEFAULT_OCTAVE = 4; // A = C4 = MIDI 60
export const MIN_OCTAVE = 0;
export const MAX_OCTAVE = 7;

export const clampOctave = (o: number) => Math.min(MAX_OCTAVE, Math.max(MIN_OCTAVE, o));

/** MIDI pitch of a key at an octave, or null for a key that is not on the piano. */
export function pitchForKey(code: string, octave: number): Midi | null {
  const semitone = KEY_SEMITONES[code];
  if (semitone === undefined) return null;
  const pitch = 12 * (octave + 1) + semitone;
  return pitch >= LIMITS.minPitch && pitch <= LIMITS.maxPitch ? pitch : null;
}
