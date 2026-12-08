// Pure: everything the Tone layer plays comes from here (ARCHITECTURE §4.3).
import { loopTicks, type Sketch, type Track } from '@/model';
import { renderChordTrack } from '@/theory';
import type { ScheduledNote } from './types';

/** Notes shorter than this after clipping are inaudible; dropping them keeps on/off pairs sane. */
export const MIN_NOTE_TICKS = 2;

/** Solo wins over mute: if any track is soloed only soloed tracks play, muted or not. */
export function isAudible(sketch: Sketch, track: Track): boolean {
  return sketch.tracks.some((t) => t.solo) ? track.solo : !track.muted;
}

export function buildSchedule(sketch: Sketch): ScheduledNote[] {
  const end = loopTicks(sketch);
  const tagged: Array<{ order: number; note: ScheduledNote }> = [];
  sketch.tracks.forEach((track, order) => {
    if (!isAudible(sketch, track)) return;
    const notes = track.kind === 'chords' ? renderChordTrack(track, sketch) : track.notes;
    for (const n of notes) {
      if (!(n.start >= 0) || n.start >= end) continue; // past the loop: kept in the sketch, not played
      const duration = Math.min(n.duration, end - n.start); // notes that cross the loop end are cut
      if (!(duration >= MIN_NOTE_TICKS)) continue;
      tagged.push({
        order,
        note: {
          trackId: track.id,
          pitch: n.pitch,
          start: n.start,
          duration,
          velocity: Math.min(127, Math.max(1, n.velocity)),
        },
      });
    }
  });
  // Deterministic: time, then pitch, then track order.
  tagged.sort(
    (a, b) => a.note.start - b.note.start || a.note.pitch - b.note.pitch || a.order - b.order,
  );
  return tagged.map((t) => t.note);
}
