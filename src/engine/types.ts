// CONTRACT (docs/ARCHITECTURE.md §4.3). Changing anything here is a contract change.
import type { Id, Midi, Sketch, Tick } from '@/model';

export type EngineState = 'locked' | 'stopped' | 'playing'; // locked = AudioContext not yet started

export interface AudioEngine {
  /** Must be called from a user gesture (the first Play click). */
  unlock(): Promise<void>;
  /** Rebuild the full schedule. Cheap, and fine while playing (D-010). */
  setSketch(sketch: Sketch): void;
  /** Always loops, from bar 1. */
  play(): void;
  /** Releases all voices and returns to the start. */
  stop(): void;
  getState(): EngineState;
  onStateChange(cb: (s: EngineState) => void): () => void;
  /** Position inside the loop. Poll from requestAnimationFrame; never put it in React state. */
  getPositionTicks(): Tick;
  setMetronome(on: boolean): void;
  /** Audition a note through the track's instrument. */
  previewNote(trackId: Id, pitch: Midi, duration?: Tick): void;
  /** Live input (stream G). */
  startNote(trackId: Id, pitch: Midi, velocity: number): void;
  stopNote(trackId: Id, pitch: Midi): void;
  /** WAV export (stream F). */
  renderOffline(sketch: Sketch, loops: number): Promise<AudioBuffer>;
  dispose(): void;
}

export type FakeEngine = AudioEngine & { calls: Array<[string, unknown[]]> };

/** One note on the loop timeline, after mute/solo and clipping to the loop. */
export interface ScheduledNote {
  trackId: Id;
  pitch: Midi;
  start: Tick;
  duration: Tick;
  velocity: number;
}
