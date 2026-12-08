// The validating edge for stored or imported sketches (IndexedDB, JSON import, localStorage).
// Bump `schemaVersion` in types.ts and add a step here whenever stored data changes shape.
import { DEFAULTS, INSTRUMENT_IDS, LIMITS } from './constants';
import { createDefaultSketch } from './factories';
import { clampNote } from './ops';
import type {
  ChordTrack,
  InstrumentId,
  Key,
  Note,
  NoteTrack,
  Sketch,
  Track,
  Voicing,
} from './types';

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);
const bool = (v: unknown) => v === true;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function toNote(v: unknown): Note | null {
  if (!isRec(v) || typeof v.id !== 'string') return null;
  if (![v.pitch, v.start, v.duration].every((x) => typeof x === 'number' && Number.isFinite(x)))
    return null;
  return clampNote({
    id: v.id,
    pitch: v.pitch as number,
    start: v.start as number,
    duration: v.duration as number,
    velocity: num(v.velocity, DEFAULTS.velocity),
  });
}

function toVoicing(v: unknown): Voicing {
  const r = isRec(v) ? v : {};
  const pattern = r.pattern === 'arp-up' || r.pattern === 'pulse-8' ? r.pattern : 'block';
  return { octave: clamp(Math.round(num(r.octave, 4)), 1, 7), bass: r.bass !== false, pattern };
}

function toTrack(v: unknown): Track | null {
  if (!isRec(v) || typeof v.id !== 'string') return null;
  const instrument: InstrumentId = INSTRUMENT_IDS.includes(v.instrument as InstrumentId)
    ? (v.instrument as InstrumentId)
    : 'keys';
  const base = {
    id: v.id,
    name: str(v.name, 'Track'),
    instrument,
    volume: clamp(num(v.volume, DEFAULTS.volume), 0, 1),
    muted: bool(v.muted),
    solo: bool(v.solo),
  };
  if (v.kind === 'chords') {
    const t: ChordTrack = {
      ...base,
      kind: 'chords',
      text: str(v.text, ''),
      voicing: toVoicing(v.voicing),
    };
    return t;
  }
  if (v.kind === 'notes') {
    const notes = Array.isArray(v.notes)
      ? v.notes.map(toNote).filter((n): n is Note => n !== null)
      : [];
    const t: NoteTrack = { ...base, kind: 'notes', notes };
    return t;
  }
  return null;
}

function toKey(v: unknown): Key {
  const r = isRec(v) ? v : {};
  return {
    tonic: ((Math.round(num(r.tonic, 0)) % 12) + 12) % 12,
    mode: r.mode === 'minor' ? 'minor' : 'major',
  };
}

/** Validate and normalize anything that claims to be a sketch. Throws on data that can't be one. */
export function migrate(raw: unknown): Sketch {
  if (!isRec(raw)) throw new Error('Not a sketch: expected an object');
  if (raw.schemaVersion !== 1)
    throw new Error(`Unsupported sketch schemaVersion: ${String(raw.schemaVersion)}`);
  if (typeof raw.id !== 'string') throw new Error('Not a sketch: missing id');

  const tracks: Track[] = [];
  let chordTracks = 0;
  for (const t of Array.isArray(raw.tracks) ? raw.tracks : []) {
    const track = toTrack(t);
    if (!track || tracks.length >= LIMITS.maxTracks) continue;
    if (track.kind === 'chords' && ++chordTracks > LIMITS.maxChordTracks) continue; // D-017
    tracks.push(track);
  }
  if (tracks.length === 0) throw new Error('Not a sketch: no valid tracks');

  const fallback = createDefaultSketch(new Date(num(raw.createdAt, Date.now())));
  return {
    schemaVersion: 1,
    id: raw.id,
    name: str(raw.name, fallback.name),
    createdAt: num(raw.createdAt, fallback.createdAt),
    updatedAt: num(raw.updatedAt, fallback.updatedAt),
    bpm: clamp(Math.round(num(raw.bpm, DEFAULTS.bpm)), LIMITS.minBpm, LIMITS.maxBpm),
    beatsPerBar: raw.beatsPerBar === 3 ? 3 : 4,
    lengthBars: clamp(
      Math.round(num(raw.lengthBars, DEFAULTS.lengthBars)),
      LIMITS.minBars,
      LIMITS.maxBars,
    ),
    key: toKey(raw.key),
    tracks,
  };
}
