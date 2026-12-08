// M0 version, extended by stream B. Pure: everything the Tone layer plays comes from here.
import { loopTicks, type Sketch } from '@/model';
import { renderChordTrack } from '@/theory';
import type { ScheduledNote } from './types';

export function buildSchedule(sketch: Sketch): ScheduledNote[] {
  const end = loopTicks(sketch);
  const anySolo = sketch.tracks.some((t) => t.solo);
  const out: ScheduledNote[] = [];
  for (const track of sketch.tracks) {
    const audible = anySolo ? track.solo : !track.muted;
    if (!audible) continue;
    const notes = track.kind === 'chords' ? renderChordTrack(track, sketch) : track.notes;
    for (const n of notes) {
      if (n.start >= end) continue; // past the loop: kept in the sketch, not played
      out.push({
        trackId: track.id,
        pitch: n.pitch,
        start: n.start,
        duration: Math.min(n.duration, end - n.start), // notes that cross the loop end are cut
        velocity: n.velocity,
      });
    }
  }
  return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}
