// M0 STUB, replaced by stream B: every track plays through one PolySynth, no per-track channels,
// no presets, no metronome, no offline render. Enough to hear the loop.
import * as Tone from 'tone';
import { type Id, loopTicks, type Midi, PPQ, type Sketch, type Tick } from '@/model';
import { buildSchedule } from './schedule';
import type { AudioEngine, EngineState, ScheduledNote } from './types';

const PREVIEW_TICKS = PPQ / 2;

/** Tone.Part events carry their time in the value; the callback receives the rest. */
type TimedNote = ScheduledNote & { time: string };

export function createToneEngine(): AudioEngine {
  const listeners = new Set<(s: EngineState) => void>();
  let state: EngineState = 'locked';
  let sketch: Sketch | null = null;
  let synth: Tone.PolySynth | null = null;
  let part: Tone.Part<TimedNote> | null = null;
  let metronome = false; // stored only; the click arrives with stream B

  const transport = () => Tone.getTransport();
  const setState = (s: EngineState) => {
    if (s === state) return;
    state = s;
    for (const cb of [...listeners]) cb(s);
  };
  const freq = (pitch: Midi) => Tone.Frequency(pitch, 'midi').toFrequency();

  /** D-010: rebuild the whole schedule on every change; no diffing. */
  function rebuild() {
    if (!sketch || !synth) return;
    const t = transport();
    t.bpm.value = sketch.bpm;
    t.loop = true;
    t.loopStart = 0;
    t.loopEnd = `${loopTicks(sketch)}i`;
    part?.dispose();
    const s = synth;
    part = new Tone.Part<TimedNote>(
      (time, n) => s.triggerAttackRelease(freq(n.pitch), `${n.duration}i`, time, n.velocity / 127),
      buildSchedule(sketch).map((n) => ({ time: `${n.start}i`, ...n })),
    ).start(0);
  }

  return {
    async unlock() {
      if (state !== 'locked') return;
      await Tone.start();
      transport().PPQ = PPQ;
      synth = new Tone.PolySynth({ voice: Tone.Synth, maxPolyphony: 32 }).toDestination();
      synth.volume.value = -10;
      setState('stopped');
      rebuild();
    },
    setSketch(next) {
      sketch = next;
      rebuild();
    },
    play() {
      if (state !== 'stopped') return;
      transport().start();
      setState('playing');
    },
    stop() {
      if (state !== 'playing') return;
      transport().stop();
      synth?.releaseAll();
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
    previewNote(_trackId: Id, pitch: Midi, duration: Tick = PREVIEW_TICKS) {
      synth?.triggerAttackRelease(freq(pitch), `${duration}i`);
    },
    startNote(_trackId: Id, pitch: Midi, velocity: number) {
      synth?.triggerAttack(freq(pitch), undefined, velocity / 127);
    },
    stopNote(_trackId: Id, pitch: Midi) {
      synth?.triggerRelease(freq(pitch));
    },
    async renderOffline() {
      throw new Error('Offline rendering arrives with stream F');
    },
    dispose() {
      part?.dispose();
      synth?.dispose();
      transport().stop();
      listeners.clear();
      void metronome;
    },
  };
}
