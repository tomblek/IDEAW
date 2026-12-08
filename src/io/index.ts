import type { AudioEngine } from '@/engine';
import type { Sketch } from '@/model';
import { copyText, downloadBlob } from './download';
import { exportMidi, midiFileName, safeFileName } from './midi';
import { encodeWav, wavFileName } from './wav';

export { copyText, downloadBlob } from './download';
export { exportMidi, GM_PROGRAM, midiFileName, safeFileName, sketchToMidi } from './midi';
export { readSharedSketch, shareUrl } from './share';
export { encodeWav, type PcmSource, wavFileName } from './wav';

export const WAV_LOOP_OPTIONS = [1, 2, 4] as const;

export function downloadMidi(sketch: Sketch): void {
  downloadBlob(exportMidi(sketch), midiFileName(sketch));
}

/** Renders through the engine (D-0xx: the same instruments as playback), then saves a 16-bit WAV. */
export async function downloadWav(engine: AudioEngine, sketch: Sketch, loops: number) {
  const buffer = await engine.renderOffline(sketch, loops);
  downloadBlob(
    new Blob([encodeWav(buffer)], { type: 'audio/wav' }),
    wavFileName(safeFileName(sketch.name), loops),
  );
}

/** The first chord track's text, e.g. "| C | Am | F | G |". False if there is none or copy failed. */
export async function copyChordText(sketch: Sketch): Promise<boolean> {
  const track = sketch.tracks.find((t) => t.kind === 'chords');
  return track?.kind === 'chords' ? copyText(track.text) : false;
}
