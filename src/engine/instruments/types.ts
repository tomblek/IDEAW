import type * as Tone from 'tone';
import type { Midi } from '@/model';

/** What the engine needs from a preset. Times are AudioContext seconds; velocity is 0–1. */
export interface Instrument {
  readonly output: Tone.ToneAudioNode;
  noteOn(pitch: Midi, time: number, velocity: number): void;
  noteOff(pitch: Midi, time: number): void;
  releaseAll(time?: number): void;
  dispose(): void;
}

export interface InstrumentOptions {
  /**
   * Chord tracks need several voices at once. `lead` and `bass` are monophonic on note tracks
   * (legato, glide) but play as a small poly synth on a chord track.
   */
  polyphonic: boolean;
}
