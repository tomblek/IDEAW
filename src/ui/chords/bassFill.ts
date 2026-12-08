import type { Id, NoteTrack, Track } from '@/model';

/**
 * Which note track "Fill bass" writes to: the selected one if it is a bass-instrument track, else the first
 * bass-instrument track, else the selected note track, else the first note track. Null when there is none.
 */
export function bassTarget(tracks: readonly Track[], selectedId: Id | null): NoteTrack | null {
  const notes = tracks.filter((t): t is NoteTrack => t.kind === 'notes');
  const selected = notes.find((t) => t.id === selectedId);
  if (selected?.instrument === 'bass') return selected;
  return notes.find((t) => t.instrument === 'bass') ?? selected ?? notes[0] ?? null;
}
