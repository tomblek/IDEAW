// CONTRACT (docs/ARCHITECTURE.md §4.4). One store, one source of truth: the Sketch document.
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  createChordTrack,
  createDefaultSketch,
  createNote,
  createNoteTrack,
  type Id,
  type Note,
  type NoteTrack,
  ops,
  type Sketch,
  type Tick,
  type Track,
  type Voicing,
} from '@/model';
import { renderChordTrack } from '@/theory';
import { createHistory } from './history';

export interface AppState {
  sketch: Sketch;
  selectedTrackId: Id | null;
  /** Shared by the chord lane and the piano roll so their bars line up. */
  view: { pxPerBeat: number; scrollTick: Tick };
  canUndo: boolean;
  canRedo: boolean;
  actions: {
    /** Replace the document and clear history. */
    loadSketch(s: Sketch): void;
    setSketchProps(
      p: Partial<Pick<Sketch, 'name' | 'bpm' | 'beatsPerBar' | 'lengthBars' | 'key'>>,
    ): void;
    /** Returns null when at a limit (D-017). */
    addTrack(kind: Track['kind']): Id | null;
    updateTrack(
      id: Id,
      patch: Partial<Omit<NoteTrack, 'id' | 'kind' | 'notes'>> & { voicing?: Voicing },
    ): void;
    removeTrack(id: Id): void;
    selectTrack(id: Id): void;
    addNotes(trackId: Id, notes: Omit<Note, 'id'>[]): Id[];
    updateNotes(trackId: Id, changes: Array<Pick<Note, 'id'> & Partial<Omit<Note, 'id'>>>): void;
    deleteNotes(trackId: Id, ids: Id[]): void;
    /** Consecutive edits within 1 s coalesce into one undo step. */
    setChordText(trackId: Id, text: string): void;
    /** A new note track holding the rendered chord notes; returns its id, or null at a limit. */
    bakeChordTrack(trackId: Id): Id | null;
    undo(): void;
    redo(): void;
    /** A drag is one undo step. */
    beginGesture(): void;
    endGesture(): void;
    setView(p: Partial<AppState['view']>): void;
  };
}

/** The track the piano roll shows by default: the first note track, else the first track. */
function defaultSelection(s: Sketch): Id | null {
  return (s.tracks.find((t) => t.kind === 'notes') ?? s.tracks[0])?.id ?? null;
}

export function createAppStore(initial: Sketch = createDefaultSketch()) {
  const history = createHistory();
  return create<AppState>()(
    subscribeWithSelector((set, get) => {
      const flags = () => ({ canUndo: history.canUndo(), canRedo: history.canRedo() });
      /** Apply a document change: one history entry, a fresh `updatedAt`. No-op ops change nothing. */
      const commit = (next: Sketch, extra: Partial<AppState> = {}, coalesce?: string) => {
        const cur = get().sketch;
        if (next === cur) return;
        history.push(cur, { coalesce });
        set({ sketch: { ...next, updatedAt: Date.now() }, ...extra, ...flags() });
      };
      /** After undo/redo or a removal, the selection may point at a track that no longer exists. */
      const validSelection = (s: Sketch, sel: Id | null) =>
        sel && s.tracks.some((t) => t.id === sel) ? sel : defaultSelection(s);

      return {
        sketch: initial,
        selectedTrackId: defaultSelection(initial),
        view: { pxPerBeat: 48, scrollTick: 0 },
        canUndo: false,
        canRedo: false,
        actions: {
          loadSketch(s) {
            history.clear();
            set({ sketch: s, selectedTrackId: defaultSelection(s), ...flags() });
          },
          setSketchProps: (p) => commit(ops.setSketchProps(get().sketch, p)),
          addTrack(kind) {
            const { sketch } = get();
            if (!ops.canAddTrack(sketch, kind)) return null;
            const n = sketch.tracks.filter((t) => t.kind === 'notes').length + 1;
            const track =
              kind === 'chords'
                ? createChordTrack({ name: 'Chords', text: '' })
                : createNoteTrack({ name: `Notes ${n}`, instrument: 'keys' });
            commit(ops.addTrack(sketch, track), { selectedTrackId: track.id });
            return track.id;
          },
          updateTrack: (id, patch) => commit(ops.updateTrack(get().sketch, id, patch)),
          removeTrack(id) {
            const next = ops.removeTrack(get().sketch, id);
            commit(next, { selectedTrackId: validSelection(next, get().selectedTrackId) });
          },
          selectTrack(id) {
            if (get().sketch.tracks.some((t) => t.id === id)) set({ selectedTrackId: id });
          },
          addNotes(trackId, notes) {
            const created = notes.map((n) => createNote(n));
            commit(ops.addNotes(get().sketch, trackId, created));
            return created.map((n) => n.id);
          },
          updateNotes: (trackId, changes) =>
            commit(ops.updateNotes(get().sketch, trackId, changes)),
          deleteNotes: (trackId, ids) => commit(ops.deleteNotes(get().sketch, trackId, ids)),
          // D-007: typing in the chord text coalesces per track (1 s) into one undo step
          setChordText: (trackId, text) =>
            commit(ops.setChordText(get().sketch, trackId, text), {}, `chords:${trackId}`),
          bakeChordTrack(trackId) {
            const { sketch } = get();
            const source = sketch.tracks.find((t) => t.id === trackId);
            if (source?.kind !== 'chords' || !ops.canAddTrack(sketch, 'notes')) return null;
            const baked = createNoteTrack({
              name: `${source.name} (baked)`,
              instrument: source.instrument,
              notes: renderChordTrack(source, sketch).map((n) => createNote(n)),
            });
            commit(ops.bakeChordTrack(sketch, trackId, baked), { selectedTrackId: baked.id });
            return baked.id;
          },
          undo() {
            const prev = history.undo(get().sketch);
            if (prev)
              set({
                sketch: prev,
                selectedTrackId: validSelection(prev, get().selectedTrackId),
                ...flags(),
              });
          },
          redo() {
            const next = history.redo(get().sketch);
            if (next)
              set({
                sketch: next,
                selectedTrackId: validSelection(next, get().selectedTrackId),
                ...flags(),
              });
          },
          beginGesture: () => history.beginGesture(),
          endGesture: () => history.endGesture(),
          setView: (p) => set({ view: { ...get().view, ...p } }),
        },
      };
    }),
  );
}

/** The app's single store. Tests make their own with `createAppStore()`. */
export const useApp = createAppStore();

export type { History } from './history';
export { createHistory, HISTORY_CAP } from './history';
