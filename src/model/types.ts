// CONTRACT (docs/ARCHITECTURE.md §4.1). Changing anything here is a contract change.

export type Id = string; // nanoid(10)
export type Tick = number; // integer ticks; PPQ ticks per quarter note
export type Midi = number; // 0–127, 60 = C4
export type PitchClass = number; // 0–11, 0 = C

export type ScaleMode = 'major' | 'minor';
export interface Key {
  tonic: PitchClass;
  mode: ScaleMode;
}

export type InstrumentId = 'keys' | 'pad' | 'pluck' | 'lead' | 'bass';

export interface Note {
  id: Id;
  pitch: Midi;
  start: Tick; // from sketch start
  duration: Tick; // > 0
  velocity: number; // 1–127, default 100
}

interface TrackBase {
  id: Id;
  name: string;
  instrument: InstrumentId;
  volume: number; // 0–1 linear, default 0.8
  muted: boolean;
  solo: boolean;
}

export interface NoteTrack extends TrackBase {
  kind: 'notes';
  notes: Note[];
}

export interface Voicing {
  octave: number; // center octave, default 4
  bass: boolean; // add a bass note, default true
  pattern: 'block' | 'arp-up' | 'pulse-8'; // v1 implements 'block'; the others come in stream H
}

export interface ChordTrack extends TrackBase {
  kind: 'chords';
  /** SOURCE OF TRUTH (D-006), e.g. "C Am F G" or "| C | Am | F | G |". Letter names only (D-019). */
  text: string;
  voicing: Voicing;
}

export type Track = NoteTrack | ChordTrack;

export interface Sketch {
  schemaVersion: 1;
  id: Id;
  name: string;
  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms; set by the store on every change
  bpm: number; // 40–240
  beatsPerBar: 3 | 4; // the beat is a quarter note
  lengthBars: number; // loop length, 1–32
  key: Key;
  tracks: Track[]; // 1–6 (D-021), at most one ChordTrack (D-017)
}
