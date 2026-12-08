import * as Tone from 'tone';
import type { Midi } from '@/model';
import type { Instrument } from './types';

const freq = (pitch: Midi) => Tone.Frequency(pitch, 'midi').toFrequency();

function disposeAll(...nodes: Tone.ToneAudioNode[]) {
  for (const n of new Set(nodes)) n.dispose();
}

/**
 * Wraps a PolySynth (voices are keyed by frequency, so noteOff finds the right one).
 * `PolySynth.releaseAll` silences voices but leaves them flagged as unreleased, and a later
 * `triggerRelease` of the same pitch would then pick that stale entry and leave the new voice
 * ringing. So we count what we started and release each voice through `triggerRelease`.
 */
export function polyInstrument(
  synth: Tone.PolySynth,
  output: Tone.ToneAudioNode,
  extra: Tone.ToneAudioNode[] = [],
): Instrument {
  const active = new Map<Midi, number>();
  return {
    output,
    noteOn(pitch, time, velocity) {
      active.set(pitch, (active.get(pitch) ?? 0) + 1);
      synth.triggerAttack(freq(pitch), time, velocity);
    },
    noteOff(pitch, time) {
      const n = active.get(pitch) ?? 0;
      if (n === 0) return;
      if (n === 1) active.delete(pitch);
      else active.set(pitch, n - 1);
      synth.triggerRelease(freq(pitch), time);
    },
    releaseAll(time) {
      for (const [pitch, n] of active)
        for (let i = 0; i < n; i++) synth.triggerRelease(freq(pitch), time);
      active.clear();
    },
    dispose: () => disposeAll(synth, output, ...extra),
  };
}

/**
 * Wraps a monophonic synth. Overlapping notes play legato (the glide is the point), and an
 * off event only releases if its pitch is still the one sounding, so the note-off of an earlier
 * note can never cut the note that replaced it.
 */
export function monoInstrument(
  synth: Tone.MonoSynth,
  output: Tone.ToneAudioNode,
  extra: Tone.ToneAudioNode[] = [],
): Instrument {
  let current: Midi | null = null;
  return {
    output,
    noteOn(pitch, time, velocity) {
      current = pitch;
      synth.triggerAttack(freq(pitch), time, velocity);
    },
    noteOff(pitch, time) {
      if (current !== pitch) return;
      current = null;
      synth.triggerRelease(time);
    },
    releaseAll(time) {
      current = null;
      synth.triggerRelease(time);
    },
    dispose: () => disposeAll(synth, output, ...extra),
  };
}
