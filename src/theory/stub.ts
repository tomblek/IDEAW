// M0 STUB, replaced by stream A: free mode only, plain triads in root position, no bass,
// no bar lines, no `%`, no comments. It exists so the engine and UI streams can make sound first.
import { Chord, Note } from 'tonal';
import {
  type ChordTrack,
  loopTicks,
  type Note as NoteT,
  PPQ,
  type Sketch,
  type Voicing,
} from '@/model';
import type { ChordEvent, ParseError, Progression } from './types';

const HOLD = '-';
const RESTS = new Set(['_', 'NC', 'N.C.']);

export function parseProgression(text: string, ctx: { beatsPerBar: 3 | 4 }): Progression {
  const bar = PPQ * ctx.beatsPerBar;
  const events: ChordEvent[] = [];
  const errors: ParseError[] = [];
  let bars = 0;
  for (const m of text.matchAll(/\S+/g)) {
    const token = m[0];
    const src: [number, number] = [m.index, m.index + token.length];
    if (token === '|') continue; // bar lines are not parsed yet: every token is one bar
    const start = bars * bar;
    bars++;
    if (token === HOLD) {
      const prev = events.at(-1);
      if (prev) prev.duration += bar;
      continue;
    }
    if (RESTS.has(token)) continue;
    const chord = Chord.get(token);
    const root = chord.empty ? NaN : Note.chroma(chord.tonic ?? '');
    if (chord.empty || Number.isNaN(root)) {
      errors.push({ message: `Unknown chord "${token}"`, src });
      continue;
    }
    const pitchClasses = chord.notes
      .map((n) => Note.chroma(n))
      .filter((c): c is number => c !== undefined);
    events.push({ symbol: token, root, bass: null, pitchClasses, start, duration: bar, src });
  }
  return { events, bars, errors };
}

/** Root position, ascending from the root in the voicing's octave. */
export function voiceProgression(events: ChordEvent[], voicing: Voicing): Omit<NoteT, 'id'>[] {
  const base = 12 * (voicing.octave + 1);
  return events.flatMap((e) => {
    // Order the pitch classes by distance above the root so the chord stacks upward.
    const sorted = [...new Set(e.pitchClasses)].sort(
      (a, b) => ((a - e.root + 12) % 12) - ((b - e.root + 12) % 12),
    );
    return sorted.map((pc) => ({
      pitch: base + e.root + ((pc - e.root + 12) % 12),
      start: e.start,
      duration: e.duration,
      velocity: 85,
    }));
  });
}

/** Parse + voice + loop-fill (or truncate) to the sketch length. Ids are deterministic. */
export function renderChordTrack(track: ChordTrack, sketch: Sketch): NoteT[] {
  const prog = parseProgression(track.text, { beatsPerBar: sketch.beatsPerBar });
  const once = voiceProgression(prog.events, track.voicing);
  const length = loopTicks(sketch);
  const span = Math.max(prog.bars * PPQ * sketch.beatsPerBar, 1);
  const notes: NoteT[] = [];
  for (let offset = 0; offset < length && once.length > 0; offset += span) {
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
  return notes;
}
