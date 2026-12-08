import { nanoid } from 'nanoid';
import { DEFAULTS } from './constants';
import type { ChordTrack, Id, Note, NoteTrack, Sketch } from './types';

export function newId(): Id {
  return nanoid(10);
}

export function createNote(n: Omit<Note, 'id' | 'velocity'> & { velocity?: number }): Note {
  return { id: newId(), velocity: DEFAULTS.velocity, ...n };
}

export function createNoteTrack(partial: Partial<NoteTrack> = {}): NoteTrack {
  return {
    id: newId(),
    name: 'Notes',
    instrument: 'pluck',
    volume: DEFAULTS.volume,
    muted: false,
    solo: false,
    ...partial,
    kind: 'notes',
    notes: partial.notes ?? [],
  };
}

export function createChordTrack(partial: Partial<ChordTrack> = {}): ChordTrack {
  return {
    id: newId(),
    name: 'Chords',
    instrument: 'keys',
    volume: DEFAULTS.volume,
    muted: false,
    solo: false,
    text: DEFAULTS.chordText,
    ...partial,
    kind: 'chords',
    voicing: { octave: 4, bass: true, pattern: 'block', ...partial.voicing },
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `Sketch MM-DD HH:MM`, local time of creation (docs/PRODUCT.md § Default sketch). */
export function defaultSketchName(d: Date): string {
  return `Sketch ${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 100 BPM, 4/4, 4 bars, C major; Chords `C Am F G`, an empty Melody and an empty Bass. */
export function createDefaultSketch(now: Date = new Date()): Sketch {
  const t = now.getTime();
  return {
    schemaVersion: 1,
    id: newId(),
    name: defaultSketchName(now),
    createdAt: t,
    updatedAt: t,
    bpm: DEFAULTS.bpm,
    beatsPerBar: DEFAULTS.beatsPerBar,
    lengthBars: DEFAULTS.lengthBars,
    key: { tonic: 0, mode: 'major' },
    tracks: [
      createChordTrack({ name: 'Chords', instrument: 'keys' }),
      createNoteTrack({ name: 'Melody', instrument: 'pluck' }),
      createNoteTrack({ name: 'Bass', instrument: 'bass' }),
    ],
  };
}
