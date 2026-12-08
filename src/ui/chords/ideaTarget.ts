import type { Id, NoteTrack, Track } from '@/model';

/**
 * Which note track "Idea" writes its melody to: the selected note track, else the first note track that
 * is not a bass instrument, else the first note track. Null when the sketch has no note track.
 */
export function ideaTarget(tracks: readonly Track[], selectedId: Id | null): NoteTrack | null {
  const notes = tracks.filter((t): t is NoteTrack => t.kind === 'notes');
  return (
    notes.find((t) => t.id === selectedId) ??
    notes.find((t) => t.instrument !== 'bass') ??
    notes[0] ??
    null
  );
}
