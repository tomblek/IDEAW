import { type ChordTrack, loopTicks, type Note, PPQ, type Sketch, type Voicing } from '@/model';
import { parseProgression } from './parser';
import { voiceProgression } from './voicing';

const CACHE_LIMIT = 32;
const cache = new Map<string, Note[]>();

function cacheKey(track: ChordTrack, sketch: Sketch): string {
  const v: Voicing = track.voicing;
  // D-019: the key is deliberately not part of this; it never changes the notes.
  return [
    track.id,
    sketch.beatsPerBar,
    sketch.lengthBars,
    v.octave,
    v.bass,
    v.pattern,
    track.text,
  ].join('\u0000');
}

/**
 * Parse + voice + loop-fill (or cut) to the sketch length. Ids are deterministic (`${track.id}:${i}`).
 * Memoized on (text, voicing, beatsPerBar, lengthBars). The returned array is shared: don't mutate it.
 */
export function renderChordTrack(track: ChordTrack, sketch: Sketch): Note[] {
  const key = cacheKey(track, sketch);
  const hit = cache.get(key);
  if (hit) return hit;

  const prog = parseProgression(track.text, { beatsPerBar: sketch.beatsPerBar });
  const once = voiceProgression(prog.events, track.voicing);
  const length = loopTicks(sketch);
  const span = prog.bars * PPQ * sketch.beatsPerBar;
  const notes: Note[] = [];
  for (let offset = 0; span > 0 && offset < length; offset += span) {
    for (const n of once) {
      const start = n.start + offset;
      if (start >= length) continue;
      notes.push({
        ...n,
        start,
        duration: Math.min(n.duration, length - start),
        id: `${track.id}:${notes.length}`,
      });
    }
  }

  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, notes);
  return notes;
}
