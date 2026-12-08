// WAV export's audio source (stream F): the same schedule and instrument factories as live
// playback, rendered faster than real time in an OfflineAudioContext. Absolute times in seconds
// are enough here: tempo is constant per sketch (ARCHITECTURE §5), so no Transport is needed.
import * as Tone from 'tone';
import { loopTicks, PPQ, type Sketch } from '@/model';
import { offTick } from './events';
import { createInstrument } from './instruments';
import { volumeToDb } from './levels';
import { buildSchedule } from './schedule';

export const OFFLINE_SAMPLE_RATE = 44100;
/** Silence after the last loop so release tails (pads: 1.6 s) are not cut off. */
export const TAIL_SECONDS = 2;
const MASTER_THRESHOLD_DB = -2; // same as the live master limiter

export const ticksToSeconds = (ticks: number, bpm: number): number => (ticks / PPQ) * (60 / bpm);

export async function renderOffline(sketch: Sketch, loops: number): Promise<AudioBuffer> {
  const count = Math.max(1, Math.floor(loops));
  const loopSeconds = ticksToSeconds(loopTicks(sketch), sketch.bpm);
  const schedule = buildSchedule(sketch);
  const buffer = await Tone.Offline(
    () => {
      const master = new Tone.Limiter(MASTER_THRESHOLD_DB).toDestination();
      const voices = new Map<string, ReturnType<typeof createInstrument>>();
      for (const track of sketch.tracks) {
        const instrument = createInstrument(track.instrument, {
          polyphonic: track.kind === 'chords',
        });
        const channel = new Tone.Channel({ volume: volumeToDb(track.volume) }).connect(master);
        instrument.output.connect(channel);
        voices.set(track.id, instrument);
      }
      for (let loop = 0; loop < count; loop++) {
        const offset = loop * loopSeconds;
        for (const n of schedule) {
          const voice = voices.get(n.trackId);
          if (!voice) continue;
          voice.noteOn(n.pitch, offset + ticksToSeconds(n.start, sketch.bpm), n.velocity / 127);
          voice.noteOff(n.pitch, offset + ticksToSeconds(offTick(n), sketch.bpm));
        }
      }
    },
    count * loopSeconds + TAIL_SECONDS,
    2,
    OFFLINE_SAMPLE_RATE,
  );
  return buffer.get() as AudioBuffer;
}
