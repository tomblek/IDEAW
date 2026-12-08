import * as Tone from 'tone';
import type { Midi } from '@/model';
import type { Instrument } from './types';

const freq = (pitch: Midi) => Tone.Frequency(pitch, 'midi').toFrequency();

function disposeAll(...nodes: Tone.ToneAudioNode[]) {
  for (const n of new Set(nodes)) n.dispose();
}

/** Wraps a PolySynth (voices are keyed by frequency, so noteOff finds the right one). */
export function polyInstrument(
  synth: Tone.PolySynth,
  output: Tone.ToneAudioNode,
  extra: Tone.ToneAudioNode[] = [],
): Instrument {
  return {
    output,
    noteOn: (pitch, time, velocity) => synth.triggerAttack(freq(pitch), time, velocity),
    noteOff: (pitch, time) => synth.triggerRelease(freq(pitch), time),
    releaseAll: (time) => synth.releaseAll(time),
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
