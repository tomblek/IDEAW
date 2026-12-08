// The real engine (stream B). Tone only plays what buildSchedule returns (ARCHITECTURE §4.3):
// each track has an instrument → channel, all channels → master limiter → output.
import * as Tone from 'tone';
import { type Id, loopTicks, type Midi, PPQ, type Sketch, type Tick, type Track } from '@/model';
import { buildEvents, noteKey, reconcile } from './events';
import { createInstrument, type Instrument } from './instruments';
import { volumeToDb } from './levels';
import { buildSchedule, isAudible } from './schedule';
import type { AudioEngine, EngineState, ScheduledNote } from './types';

const PREVIEW_TICKS = PPQ / 2;
const PREVIEW_VELOCITY = 0.8;
/** Short ramp when a channel changes level, so mute/solo never clicks. */
const RAMP_SECONDS = 0.03;
const MUTED_DB = -90;
const MASTER_THRESHOLD_DB = -2;

interface TrackNode {
  instrumentId: Track['instrument'];
  polyphonic: boolean;
  instrument: Instrument;
  channel: Tone.Channel;
}

export function createToneEngine(): AudioEngine {
  // `?debug=engine` shows an audition panel (src/engine/debug.ts); loaded lazily, dev use only.
  if (
    typeof location !== 'undefined' &&
    new URLSearchParams(location.search).get('debug') === 'engine'
  )
    void import('./debug').then((m) => m.mountEngineDebug());
  const listeners = new Set<(s: EngineState) => void>();
  let state: EngineState = 'locked';
  let unlocking: Promise<void> | null = null;
  let sketch: Sketch | null = null;
  let metronome = false;

  let master: Tone.Limiter | null = null;
  let click: Tone.Synth | null = null;
  const nodes = new Map<Id, TrackNode>();
  /** Voices currently sounding because of scheduled events (for orphan release on live edits). */
  const held = new Map<string, { trackId: Id; pitch: Midi }>();
  let eventIds: number[] = [];
  let schedule: ScheduledNote[] = [];

  const transport = () => Tone.getTransport();
  const setState = (s: EngineState) => {
    if (s === state) return;
    state = s;
    for (const cb of [...listeners]) cb(s);
  };

  function syncTracks(sk: Sketch) {
    if (!master) return;
    const seen = new Set<Id>();
    for (const track of sk.tracks) {
      seen.add(track.id);
      const polyphonic = track.kind === 'chords';
      let node = nodes.get(track.id);
      if (node && (node.instrumentId !== track.instrument || node.polyphonic !== polyphonic)) {
        disposeNode(node, track.id);
        node = undefined;
      }
      if (!node) {
        const instrument = createInstrument(track.instrument, { polyphonic });
        const channel = new Tone.Channel({ volume: MUTED_DB });
        instrument.output.connect(channel);
        channel.connect(master);
        node = { instrumentId: track.instrument, polyphonic, instrument, channel };
        nodes.set(track.id, node);
      }
      const db = isAudible(sk, track) ? volumeToDb(track.volume) : MUTED_DB;
      node.channel.volume.rampTo(Math.max(db, MUTED_DB), RAMP_SECONDS);
    }
    for (const [id, node] of [...nodes]) {
      if (seen.has(id)) continue;
      disposeNode(node, id);
    }
  }

  function disposeNode(node: TrackNode, id: Id) {
    node.instrument.releaseAll();
    node.instrument.dispose();
    node.channel.dispose();
    nodes.delete(id);
    for (const [k, v] of [...held]) if (v.trackId === id) held.delete(k);
  }

  function fireOn(trackId: Id, pitch: Midi, velocity: number, time: number) {
    const key = noteKey(trackId, pitch);
    const node = nodes.get(trackId);
    if (held.has(key)) node?.instrument.noteOff(pitch, time); // never leave a voice without an owner
    node?.instrument.noteOn(pitch, time, velocity / 127);
    held.set(key, { trackId, pitch });
  }
  function fireOff(trackId: Id, pitch: Midi, time: number) {
    nodes.get(trackId)?.instrument.noteOff(pitch, time);
    held.delete(noteKey(trackId, pitch));
  }

  /** D-010: rebuild the whole schedule on every change; no diffing of notes. */
  function rebuild() {
    if (!sketch || !master) return;
    const t = transport();
    t.bpm.value = sketch.bpm;
    t.loop = true;
    t.loopStart = 0;
    t.loopEnd = `${loopTicks(sketch)}i`;

    syncTracks(sketch);

    for (const id of eventIds) t.clear(id);
    schedule = buildSchedule(sketch);
    eventIds = buildEvents(schedule).map((e) =>
      t.schedule(
        (time) =>
          e.type === 'on'
            ? fireOn(e.trackId, e.pitch, e.velocity, time)
            : fireOff(e.trackId, e.pitch, time),
        `${e.tick}i`,
      ),
    );

    if (state === 'playing') {
      // Live edit: no stop. Release voices the new schedule no longer owns, start the ones that
      // should already be sounding under the playhead (a note just drawn or moved there).
      const now = Tone.now();
      const diff = reconcile(held, schedule, Math.floor(t.ticks));
      for (const v of diff.release) fireOff(v.trackId, v.pitch, now);
      for (const n of diff.attack) fireOn(n.trackId, n.pitch, n.velocity, now);
    }
  }

  function releaseEverything() {
    const now = Tone.now();
    for (const node of nodes.values()) node.instrument.releaseAll(now);
    held.clear();
  }

  async function doUnlock() {
    await Tone.start();
    const t = transport();
    t.PPQ = PPQ;
    master = new Tone.Limiter(MASTER_THRESHOLD_DB).toDestination();
    click = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.02 },
      volume: -24,
    }).connect(master);
    // The click is global transport work, not part of any track's schedule.
    t.scheduleRepeat(
      (time) => {
        if (!metronome || !sketch || !click) return;
        const beat = Math.round(t.getTicksAtTime(time) / PPQ) % sketch.beatsPerBar;
        click.triggerAttackRelease(beat === 0 ? 1500 : 1000, 0.03, time, beat === 0 ? 1 : 0.6);
      },
      `${PPQ}i`,
      0,
    );
    setState('stopped');
    rebuild();
  }

  return {
    unlock() {
      if (state !== 'locked') return Promise.resolve();
      unlocking ??= doUnlock();
      return unlocking;
    },
    setSketch(next) {
      sketch = next;
      rebuild(); // no-op until unlocked; unlock rebuilds from the stored sketch
    },
    play() {
      if (state !== 'stopped') return;
      transport().start();
      setState('playing');
    },
    stop() {
      if (state !== 'playing') return;
      transport().stop();
      releaseEverything();
      setState('stopped');
    },
    getState: () => state,
    onStateChange(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    getPositionTicks(): Tick {
      if (!sketch || state !== 'playing') return 0;
      return Math.floor(transport().ticks) % loopTicks(sketch);
    },
    setMetronome(on) {
      metronome = on;
    },
    previewNote(trackId: Id, pitch: Midi, duration: Tick = PREVIEW_TICKS) {
      const node = nodes.get(trackId);
      if (!node) return;
      const now = Tone.now();
      node.instrument.noteOn(pitch, now, PREVIEW_VELOCITY);
      node.instrument.noteOff(pitch, now + Tone.Ticks(duration).toSeconds());
    },
    startNote(trackId: Id, pitch: Midi, velocity: number) {
      nodes.get(trackId)?.instrument.noteOn(pitch, Tone.now(), velocity / 127);
    },
    stopNote(trackId: Id, pitch: Midi) {
      nodes.get(trackId)?.instrument.noteOff(pitch, Tone.now());
    },
    async renderOffline() {
      throw new Error('Offline rendering arrives with stream F');
    },
    dispose() {
      listeners.clear();
      if (state === 'locked') return;
      const t = transport();
      t.stop();
      t.cancel();
      eventIds = [];
      for (const [id, node] of [...nodes]) disposeNode(node, id);
      click?.dispose();
      master?.dispose();
      click = null;
      master = null;
      state = 'locked';
      unlocking = null;
    },
  };
}
