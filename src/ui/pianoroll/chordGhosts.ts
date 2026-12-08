// Chord-tone ghosts: for each chord, which pitch classes to tint, and over what time span (pure).
import type { PitchClass, Tick } from '@/model';

/** The part of a ChordEvent the roll needs (kept structural so tests don't build full events). */
export interface GhostEvent {
  root: PitchClass;
  bass: PitchClass | null;
  pitchClasses: readonly PitchClass[];
  start: Tick;
  duration: Tick;
}

export interface Ghost {
  start: Tick;
  duration: Tick;
  pcs: ReadonlySet<PitchClass>;
  /** Root (and slash-bass) pitch classes: drawn a little stronger. */
  roots: ReadonlySet<PitchClass>;
}

/** One ghost per chord that overlaps the loop, clipped to it. Empty chords (rests) give none. */
export function chordGhosts(events: readonly GhostEvent[], loop: Tick): Ghost[] {
  const out: Ghost[] = [];
  for (const e of events) {
    if (e.pitchClasses.length === 0 || e.start >= loop || e.duration <= 0) continue;
    out.push({
      start: e.start,
      duration: Math.min(e.duration, loop - e.start),
      pcs: new Set(e.pitchClasses),
      roots: new Set(e.bass === null ? [e.root] : [e.root, e.bass]),
    });
  }
  return out;
}

/** Ghosts reach this far (semitones) either side of the track's home pitch (C5 melody, C2 bass). */
export const GHOST_REACH = 12;

/** Tint only the rows near where the track lives, not every octave of the keyboard. */
export const inGhostRange = (pitch: number, home: number): boolean =>
  Math.abs(pitch - home) <= GHOST_REACH;
