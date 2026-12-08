// Presets are synth-only in v1 (D-011). Level plan, since nobody can listen in CI: per-voice
// trims are chosen so a 4–5 note chord at velocity ~100 peaks around -9 to -12 dBFS before the
// track channel, leaving room for several tracks under the master limiter. Filters are low-pass
// and gentle (Q <= 1.5) to take the edge off saw/square waves. Verified by rendering offline in
// a browser and reading peaks (see notes/streams/B-engine.md), not by ear.
import * as Tone from 'tone';
import type { InstrumentId } from '@/model';
import type { Instrument, InstrumentOptions } from './types';
import { monoInstrument, polyInstrument } from './wrap';

/** Electric-piano-ish FM: soft attack, bell-like decay, no sustain pedal feel. */
function keys(): Instrument {
  const synth = new Tone.PolySynth({
    voice: Tone.FMSynth,
    maxPolyphony: 16,
    options: {
      harmonicity: 2,
      modulationIndex: 1.6,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.006, decay: 0.9, sustain: 0.25, release: 0.9 },
      modulation: { type: 'sine' },
      modulationEnvelope: { attack: 0.004, decay: 0.45, sustain: 0.05, release: 0.5 },
      volume: -14,
    },
  });
  const filter = new Tone.Filter({ type: 'lowpass', frequency: 5200, Q: 0.5 });
  synth.connect(filter);
  return polyInstrument(synth, filter);
}

/** Slow, detuned saw pad under a low-pass. The soft attack hides the loop seam. */
function pad(): Instrument {
  const synth = new Tone.PolySynth({
    voice: Tone.Synth,
    maxPolyphony: 16,
    options: {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
      envelope: { attack: 0.5, decay: 0.4, sustain: 0.85, release: 1.6 },
      volume: -22,
    },
  });
  const filter = new Tone.Filter({ type: 'lowpass', frequency: 1500, Q: 0.7, rolloff: -24 });
  synth.connect(filter);
  return polyInstrument(synth, filter);
}

/** Short triangle pluck with a fast decay, rounded off at the top. */
function pluck(): Instrument {
  const synth = new Tone.PolySynth({
    voice: Tone.Synth,
    maxPolyphony: 16,
    options: {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.32, sustain: 0, release: 0.35 },
      volume: -10,
    },
  });
  const filter = new Tone.Filter({ type: 'lowpass', frequency: 4200, Q: 0.4 });
  synth.connect(filter);
  return polyInstrument(synth, filter);
}

const LEAD = {
  oscillator: { type: 'square' as const },
  envelope: { attack: 0.01, decay: 0.18, sustain: 0.55, release: 0.25 },
  filter: { type: 'lowpass' as const, Q: 1, rolloff: -24 as const },
  filterEnvelope: {
    attack: 0.01,
    decay: 0.25,
    sustain: 0.4,
    release: 0.3,
    baseFrequency: 700,
    octaves: 2.5,
  },
};

/** Square lead with a short glide; mono on note tracks, small poly on a chord track. */
function lead({ polyphonic }: InstrumentOptions): Instrument {
  if (polyphonic) {
    const synth = new Tone.PolySynth({
      voice: Tone.MonoSynth,
      maxPolyphony: 8,
      options: { ...LEAD, volume: -20 },
    });
    return polyInstrument(synth, synth);
  }
  const synth = new Tone.MonoSynth({ ...LEAD, portamento: 0.03, volume: -13 });
  return monoInstrument(synth, synth);
}

const BASS = {
  oscillator: { type: 'sawtooth' as const },
  envelope: { attack: 0.005, decay: 0.2, sustain: 0.7, release: 0.15 },
  filter: { type: 'lowpass' as const, Q: 1.5, rolloff: -24 as const },
  filterEnvelope: {
    attack: 0.005,
    decay: 0.25,
    sustain: 0.3,
    release: 0.2,
    baseFrequency: 110,
    octaves: 3,
  },
};

/** Saw bass with a plucky filter sweep; mono on note tracks, small poly on a chord track. */
function bass({ polyphonic }: InstrumentOptions): Instrument {
  if (polyphonic) {
    const synth = new Tone.PolySynth({
      voice: Tone.MonoSynth,
      maxPolyphony: 8,
      options: { ...BASS, volume: -17 },
    });
    return polyInstrument(synth, synth);
  }
  const synth = new Tone.MonoSynth({ ...BASS, volume: -10 });
  return monoInstrument(synth, synth);
}

export const PRESETS: Record<InstrumentId, (o: InstrumentOptions) => Instrument> = {
  keys,
  pad,
  pluck,
  lead,
  bass,
};
