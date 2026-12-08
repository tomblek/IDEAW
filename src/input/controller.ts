// The live-input controller: computer keyboard + Web MIDI → engine (sound) and, while armed, → the store (notes).
// It is plain TypeScript with a subscribe/getSnapshot surface; the UI reads it with useSyncExternalStore,
// so `input/` needs no React and the playhead never goes into React state (docs/ARCHITECTURE.md §1).
import type { AudioEngine } from '@/engine';
import { GRID, type Id, loopTicks, type Tick } from '@/model';
import type { useApp } from '@/store';
import { clampOctave, DEFAULT_OCTAVE, OCTAVE_DOWN, OCTAVE_UP, pitchForKey } from './keyboardMap';
import {
  browserMidiRequest,
  createMidiInput,
  type MidiDevice,
  type RequestMidiAccess,
} from './midi';
import { mergeTake, quantizeTake, type RawEvent } from './recorder';

/** idle → armed (R) → countin (one bar, on play) → recording (looping) → committed on stop/disarm → idle. */
export type RecordStatus = 'idle' | 'armed' | 'countin' | 'recording';

export interface InputSnapshot {
  status: RecordStatus;
  keysMode: boolean;
  octave: number;
  midiSupported: boolean;
  midiEnabled: boolean;
  midiDevices: MidiDevice[];
  midiDeviceId: string | null;
  /** The track that notes are played on and recorded into; null when the sketch has no note track. */
  targetTrackId: Id | null;
}

export interface InputController {
  subscribe(listener: () => void): () => void;
  getSnapshot(): InputSnapshot;
  toggleArm(): void;
  toggleKeysMode(): void;
  setOctave(octave: number): void;
  enableMidi(): Promise<boolean>;
  selectMidiDevice(id: string | null): void;
  /** Play (and record, when recording) a note; the keyboard and MIDI call these. */
  noteOn(pitch: number, velocity: number, source: string): void;
  noteOff(pitch: number, source: string): void;
  dispose(): void;
}

export interface InputOptions {
  store: typeof useApp;
  engine: AudioEngine;
  /** Quantize grid in ticks. Wire the piano roll's snap here; defaults to an eighth. */
  getGrid?: () => Tick;
  /** Web MIDI entry point; `null` = unsupported. Defaults to the browser's. Tests inject a fake. */
  requestMidi?: RequestMidiAccess | null;
  /** Where the keyboard listens. Defaults to `window`. */
  target?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  /** Metronome state to restore when the count-in ends (the app doesn't expose it; default off). */
  metronomeAfterCountIn?: boolean;
}

const DEFAULT_VELOCITY = 100;

const isTyping = (el: EventTarget | null) =>
  typeof HTMLElement !== 'undefined' &&
  el instanceof HTMLElement &&
  (el.isContentEditable ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    (el.tagName === 'INPUT' &&
      !['checkbox', 'radio', 'button', 'range'].includes((el as HTMLInputElement).type)));

export function createInput(opts: InputOptions): InputController {
  const { store, engine } = opts;
  const getGrid = opts.getGrid ?? (() => GRID.e);
  const target = opts.target ?? window;
  const listeners = new Set<() => void>();

  let snapshot: InputSnapshot = {
    status: 'idle',
    keysMode: false,
    octave: DEFAULT_OCTAVE,
    midiSupported: false,
    midiEnabled: false,
    midiDevices: [],
    midiDeviceId: null,
    targetTrackId: null,
  };
  const set = (patch: Partial<InputSnapshot>) => {
    const next = { ...snapshot, ...patch };
    if (
      (Object.keys(patch) as Array<keyof InputSnapshot>).every((k) =>
        Object.is(next[k], snapshot[k]),
      )
    )
      return;
    snapshot = next;
    for (const l of [...listeners]) l();
  };

  // ---- target track ------------------------------------------------------------------------
  /** The selected track if it holds notes, else the first note track (a chord track can't be played into). */
  const resolveTarget = (): Id | null => {
    const { sketch, selectedTrackId } = store.getState();
    const selected = sketch.tracks.find((t) => t.id === selectedTrackId);
    if (selected?.kind === 'notes') return selected.id;
    return sketch.tracks.find((t) => t.kind === 'notes')?.id ?? null;
  };
  const syncTarget = () => set({ targetTrackId: resolveTarget() });
  const unsubscribeStore = store.subscribe(
    (s) => [s.selectedTrackId, s.sketch.tracks] as const,
    syncTarget,
    {
      equalityFn: (a, b) => a[0] === b[0] && a[1] === b[1],
    },
  );
  syncTarget();

  // ---- recording ---------------------------------------------------------------------------
  let events: RawEvent[] = [];
  let countInTimer: ReturnType<typeof setTimeout> | undefined;

  const startCountIn = () => {
    if (snapshot.status !== 'armed') return;
    events = [];
    const { bpm, beatsPerBar } = store.getState().sketch;
    const barMs = (beatsPerBar * 60_000) / bpm;
    set({ status: 'countin' });
    engine.setMetronome(true); // an audible bar before the take
    countInTimer = setTimeout(() => {
      engine.setMetronome(opts.metronomeAfterCountIn ?? false);
      if (snapshot.status === 'countin') set({ status: 'recording' });
    }, barMs);
  };

  /** One undo step per take (D-007): a gesture groups the deletes and adds across tracks. */
  const commitTake = () => {
    clearTimeout(countInTimer);
    const taken = events;
    events = [];
    if (taken.length === 0) return;
    const { sketch, actions } = store.getState();
    const take = quantizeTake(taken, {
      grid: getGrid(),
      loopTicks: loopTicks(sketch),
      endTick: engine.getPositionTicks(),
    });
    const trackIds = [...new Set(take.map((t) => t.trackId))];
    if (trackIds.length === 0) return;
    actions.beginGesture();
    try {
      for (const trackId of trackIds) {
        const track = store.getState().sketch.tracks.find((t) => t.id === trackId);
        if (track?.kind !== 'notes') continue;
        const { add, removeIds } = mergeTake(
          track.notes,
          take.filter((t) => t.trackId === trackId).map((t) => t.note),
        );
        if (removeIds.length > 0) actions.deleteNotes(trackId, removeIds);
        actions.addNotes(trackId, add);
      }
    } finally {
      actions.endGesture();
    }
  };

  /** Leave count-in/recording, keeping what was played. */
  const finishTake = (next: RecordStatus) => {
    const wasLive = snapshot.status === 'countin' || snapshot.status === 'recording';
    if (snapshot.status === 'countin') engine.setMetronome(opts.metronomeAfterCountIn ?? false);
    commitTake();
    if (wasLive || snapshot.status !== next) set({ status: next });
  };

  const unsubscribeEngine = engine.onStateChange((state) => {
    if (state === 'playing' && snapshot.status === 'armed') startCountIn();
    if (state !== 'playing' && (snapshot.status === 'countin' || snapshot.status === 'recording')) {
      finishTake('idle'); // Stop ends the take; the idea is kept
    }
  });

  // ---- notes -------------------------------------------------------------------------------
  /** What each held key is sounding, so its note-off goes to the same track and pitch. */
  const held = new Map<string, { trackId: Id; pitch: number }>();

  const noteOn: InputController['noteOn'] = (pitch, velocity, source) => {
    const trackId = resolveTarget();
    if (trackId === null) return;
    const id = `${source}:${pitch}`;
    if (held.has(id)) return;
    held.set(id, { trackId, pitch });
    engine.startNote(trackId, pitch, velocity);
    if (snapshot.status === 'recording') {
      events.push({ kind: 'on', trackId, pitch, velocity, tick: engine.getPositionTicks() });
    }
  };
  const noteOff: InputController['noteOff'] = (pitch, source) => {
    const id = `${source}:${pitch}`;
    const note = held.get(id);
    if (!note) return;
    held.delete(id);
    engine.stopNote(note.trackId, note.pitch);
    if (snapshot.status === 'recording') {
      events.push({
        kind: 'off',
        trackId: note.trackId,
        pitch: note.pitch,
        velocity: 0,
        tick: engine.getPositionTicks(),
      });
    }
  };
  const releaseAll = () => {
    for (const id of [...held.keys()]) {
      const sep = id.lastIndexOf(':');
      noteOff(Number(id.slice(sep + 1)), id.slice(0, sep));
    }
  };

  // ---- computer keyboard (keys mode) --------------------------------------------------------
  /** Which pitch each physical key started, so a key-up after an octave change still ends that note. */
  const keyPitch = new Map<string, number>();
  const plain = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;

  // Capture phase: in keys mode the letters belong to the instrument, before the shortcut registry sees them.
  const onKeyDown = (e: KeyboardEvent) => {
    if (!snapshot.keysMode || e.isComposing || !plain(e) || isTyping(e.target)) return;
    if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat)
        set({ octave: clampOctave(snapshot.octave + (e.code === OCTAVE_UP ? 1 : -1)) });
      return;
    }
    const pitch = pitchForKey(e.code, snapshot.octave);
    if (pitch === null) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat || keyPitch.has(e.code)) return;
    keyPitch.set(e.code, pitch);
    noteOn(pitch, DEFAULT_VELOCITY, 'kbd');
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const pitch = keyPitch.get(e.code);
    if (pitch === undefined) return;
    keyPitch.delete(e.code);
    noteOff(pitch, 'kbd');
  };
  const onBlur = () => {
    keyPitch.clear();
    releaseAll();
  };
  target.addEventListener('keydown', onKeyDown, true);
  target.addEventListener('keyup', onKeyUp, true);
  target.addEventListener('blur', onBlur);

  // ---- Web MIDI ----------------------------------------------------------------------------
  const requestMidi = opts.requestMidi === undefined ? browserMidiRequest() : opts.requestMidi;
  set({ midiSupported: requestMidi !== null });
  const midi = createMidiInput(requestMidi, {
    onMessage: (m) =>
      m.kind === 'on' ? noteOn(m.pitch, m.velocity, 'midi') : noteOff(m.pitch, 'midi'),
    onDevicesChanged: () => {
      const devices = midi.devices();
      const stillThere = devices.some((d) => d.id === snapshot.midiDeviceId);
      if (!stillThere && snapshot.midiDeviceId !== null) midi.select(null);
      set({
        midiEnabled: true,
        midiDevices: devices,
        midiDeviceId: stillThere ? snapshot.midiDeviceId : null,
      });
    },
  });

  // ---- public ------------------------------------------------------------------------------
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    toggleArm() {
      if (snapshot.status === 'idle') {
        set({ status: 'armed' });
        if (engine.getState() === 'playing') startCountIn();
      } else {
        finishTake('idle'); // disarm: keep whatever was recorded
      }
    },
    toggleKeysMode() {
      if (snapshot.keysMode) onBlur(); // release anything still sounding
      set({ keysMode: !snapshot.keysMode });
    },
    setOctave: (octave) => set({ octave: clampOctave(octave) }),
    enableMidi: () => midi.enable(),
    selectMidiDevice(id) {
      midi.select(id);
      set({ midiDeviceId: id });
    },
    noteOn,
    noteOff,
    dispose() {
      clearTimeout(countInTimer);
      onBlur();
      midi.dispose();
      unsubscribeStore();
      unsubscribeEngine();
      target.removeEventListener('keydown', onKeyDown, true);
      target.removeEventListener('keyup', onKeyUp, true);
      target.removeEventListener('blur', onBlur);
      listeners.clear();
    },
  };
}
