// Pure, immutable edits `(sketch, args) → sketch`. The store wraps these (docs/ARCHITECTURE.md §4.4).
// Ops never read the clock or make ids: the caller passes them in, so every op is deterministic.
import { LIMITS } from './constants';
import type { ChordTrack, Id, Note, NoteTrack, Sketch, Track } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function clampNote(n: Note): Note {
  return {
    ...n,
    pitch: clamp(Math.round(n.pitch), LIMITS.minPitch, LIMITS.maxPitch),
    start: Math.max(0, Math.round(n.start)),
    duration: Math.max(1, Math.round(n.duration)),
    velocity: clamp(Math.round(n.velocity), 1, 127),
  };
}

function mapTrack(sketch: Sketch, id: Id, f: (t: Track) => Track): Sketch {
  if (!sketch.tracks.some((t) => t.id === id)) return sketch;
  return { ...sketch, tracks: sketch.tracks.map((t) => (t.id === id ? f(t) : t)) };
}

export function setSketchProps(
  sketch: Sketch,
  p: Partial<Pick<Sketch, 'name' | 'bpm' | 'beatsPerBar' | 'lengthBars' | 'key'>>,
): Sketch {
  const next = { ...sketch, ...p };
  next.bpm = clamp(Math.round(next.bpm), LIMITS.minBpm, LIMITS.maxBpm);
  next.lengthBars = clamp(Math.round(next.lengthBars), LIMITS.minBars, LIMITS.maxBars);
  next.name = next.name.trim() === '' ? sketch.name : next.name;
  return next;
}

export function canAddTrack(sketch: Sketch, kind: Track['kind']): boolean {
  if (sketch.tracks.length >= LIMITS.maxTracks) return false;
  if (kind === 'chords') {
    return sketch.tracks.filter((t) => t.kind === 'chords').length < LIMITS.maxChordTracks;
  }
  return true;
}

/** Appends `track`; returns the sketch unchanged at a limit (D-017). */
export function addTrack(sketch: Sketch, track: Track): Sketch {
  if (!canAddTrack(sketch, track.kind)) return sketch;
  return { ...sketch, tracks: [...sketch.tracks, track] };
}

export function updateTrack(
  sketch: Sketch,
  id: Id,
  patch: Partial<Omit<NoteTrack, 'id' | 'kind' | 'notes'>> & { voicing?: ChordTrack['voicing'] },
): Sketch {
  const { voicing, ...rest } = patch;
  return mapTrack(sketch, id, (t) => {
    const merged = { ...t, ...rest, volume: clamp(rest.volume ?? t.volume, 0, 1) } as Track;
    return merged.kind === 'chords' && voicing ? { ...merged, voicing } : merged;
  });
}

/** Never removes the last track (a sketch has 1–4). */
export function removeTrack(sketch: Sketch, id: Id): Sketch {
  if (sketch.tracks.length <= 1 || !sketch.tracks.some((t) => t.id === id)) return sketch;
  return { ...sketch, tracks: sketch.tracks.filter((t) => t.id !== id) };
}

function mapNotes(sketch: Sketch, trackId: Id, f: (notes: Note[]) => Note[]): Sketch {
  return mapTrack(sketch, trackId, (t) => (t.kind === 'notes' ? { ...t, notes: f(t.notes) } : t));
}

export function addNotes(sketch: Sketch, trackId: Id, notes: Note[]): Sketch {
  return mapNotes(sketch, trackId, (cur) => [...cur, ...notes.map(clampNote)]);
}

export function updateNotes(
  sketch: Sketch,
  trackId: Id,
  changes: Array<Pick<Note, 'id'> & Partial<Omit<Note, 'id'>>>,
): Sketch {
  const byId = new Map(changes.map((c) => [c.id, c]));
  return mapNotes(sketch, trackId, (cur) =>
    cur.map((n) => {
      const c = byId.get(n.id);
      return c ? clampNote({ ...n, ...c }) : n;
    }),
  );
}

export function deleteNotes(sketch: Sketch, trackId: Id, ids: Id[]): Sketch {
  const drop = new Set(ids);
  return mapNotes(sketch, trackId, (cur) => cur.filter((n) => !drop.has(n.id)));
}

export function setChordText(sketch: Sketch, trackId: Id, text: string): Sketch {
  return mapTrack(sketch, trackId, (t) => (t.kind === 'chords' ? { ...t, text } : t));
}

/**
 * Bake (D-006): add `baked`, a note track holding the rendered chord notes, right after the source.
 * `model` can't import `theory`, so the store renders the notes and passes the finished track in.
 */
export function bakeChordTrack(sketch: Sketch, sourceId: Id, baked: NoteTrack): Sketch {
  if (!canAddTrack(sketch, 'notes')) return sketch;
  const i = sketch.tracks.findIndex((t) => t.id === sourceId);
  if (i < 0) return sketch;
  const tracks = [...sketch.tracks];
  tracks.splice(i + 1, 0, baked);
  return { ...sketch, tracks };
}
