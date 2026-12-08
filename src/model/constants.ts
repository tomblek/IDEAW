import type { InstrumentId } from './types';

/** Ticks per quarter note (D-008). 480 divides evenly into triplets and matches @tonejs/midi. */
export const PPQ = 480;

export const LIMITS = {
  maxTracks: 6, // D-021 (was 4 in D-017)
  maxChordTracks: 1,
  minBars: 1,
  maxBars: 32,
  minBpm: 40,
  maxBpm: 240,
  minPitch: 21,
  maxPitch: 108,
} as const;

export const INSTRUMENT_IDS: readonly InstrumentId[] = ['keys', 'pad', 'pluck', 'lead', 'bass'];

export const DEFAULTS = {
  bpm: 100,
  beatsPerBar: 4,
  lengthBars: 4,
  velocity: 100,
  volume: 0.8,
  chordText: 'C Am F G',
} as const;
