// Idea generator (stream L, spec §8): a diatonic progression as chord text plus a short melody over it.
// Pure and seeded: the same inputs always give the same idea. The only importer of `tonal` stays the parser.
import { type Key, type Midi, type Note, PPQ, type Sketch, type Tick } from '@/model';
import { parseProgression } from './parser';
import { pitchClassName, scalePitchClasses } from './scales';
import type { Progression } from './types';

export interface IdeaInput {
  key: Key;
  lengthBars: number;
  beatsPerBar: Sketch['beatsPerBar'];
  seed: number;
}

export interface Idea {
  chordText: string;
  notes: Omit<Note, 'id'>[];
  /** The id of the progression row used (spec §8.1). */
  progression: string;
}

export interface MotifInput extends IdeaInput {
  /** The chords to write the melody over (any chord text; it is parsed like the lane does). */
  chordText: string;
}

interface Row {
  id: string;
  mode: Key['mode'];
  /** 0-based scale degrees, one per bar. */
  degrees: [number, number, number, number];
  sevenths?: boolean;
}

export const IDEA_PROGRESSIONS: readonly Row[] = [
  { id: 'pop', mode: 'major', degrees: [0, 4, 5, 3] },
  { id: 'fifties', mode: 'major', degrees: [0, 5, 3, 4] },
  { id: 'axis', mode: 'major', degrees: [5, 3, 0, 4] },
  { id: 'lift', mode: 'major', degrees: [0, 3, 5, 4] },
  { id: 'climb', mode: 'major', degrees: [0, 2, 3, 4] },
  { id: 'two-five', mode: 'major', degrees: [1, 4, 0, 5], sevenths: true },
  { id: 'turnaround', mode: 'major', degrees: [0, 5, 1, 4] },
  { id: 'plagal', mode: 'major', degrees: [3, 0, 4, 5] },
  { id: 'andalus', mode: 'minor', degrees: [0, 6, 5, 6] },
  { id: 'epic', mode: 'minor', degrees: [0, 5, 2, 6] },
  { id: 'dark', mode: 'minor', degrees: [0, 3, 6, 2] },
  { id: 'rise', mode: 'minor', degrees: [0, 2, 6, 5] },
  { id: 'drift', mode: 'minor', degrees: [0, 5, 3, 4] },
  { id: 'slow', mode: 'minor', degrees: [0, 3, 5, 6] },
  { id: 'minor-7ths', mode: 'minor', degrees: [0, 3, 6, 2], sevenths: true },
];

type Cell = ReadonlyArray<readonly [number, number]>;
/** Rhythm cells in eighths: [start, length] (spec §8.2). */
export const CELLS_44: readonly Cell[] = [
  [
    [0, 3],
    [3, 1],
    [4, 2],
    [6, 2],
  ],
  [
    [0, 2],
    [2, 1],
    [3, 1],
    [4, 4],
  ],
  [
    [0, 1],
    [1, 1],
    [2, 2],
    [4, 2],
    [6, 2],
  ],
  [
    [0, 4],
    [4, 2],
    [6, 2],
  ],
  [
    [0, 2],
    [2, 2],
    [4, 1],
    [5, 1],
    [6, 2],
  ],
  [
    [0, 3],
    [3, 3],
    [6, 2],
  ],
  [
    [0, 2],
    [2, 2],
    [4, 2],
  ],
];
export const CELLS_34: readonly Cell[] = [
  [
    [0, 3],
    [3, 1],
    [4, 2],
  ],
  [
    [0, 2],
    [2, 2],
    [4, 2],
  ],
  [
    [0, 1],
    [1, 1],
    [2, 2],
    [4, 2],
  ],
  [
    [0, 4],
    [4, 2],
  ],
  [
    [0, 3],
    [3, 3],
  ],
  [
    [0, 2],
    [2, 2],
  ],
];

const EIGHTH = PPQ / 2;
const LOW = 60;
const HIGH = 84;
const CENTER = 72;
const STEPS = [-2, -1, -1, 0, 1, 1, 2];

/** mulberry32. */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: () => number, list: readonly T[]): T =>
  list[Math.floor(rng() * list.length)] as T;

/** The chord letter for a scale degree: a triad, or with the diatonic seventh (`maj7`, `m7`, `7`, `m7b5`). */
function chordLetter(key: Key, degree: number, seventh: boolean): string {
  const scale = scalePitchClasses(key);
  const root = scale[degree] ?? 0;
  const above = (n: number) => ((((scale[(degree + n) % 7] ?? 0) - root) % 12) + 12) % 12;
  const [third, fifth, sev] = [above(2), above(4), above(6)];
  const name = pitchClassName(root);
  if (third === 4) return name + (seventh ? (sev === 11 ? 'maj7' : '7') : '');
  if (fifth === 6) return name + (seventh ? 'm7b5' : 'dim');
  return name + (seventh ? 'm7' : 'm');
}

/** Chord text for the loop (spec §8.1): the progression's four chords, spread over short loops. */
function chordTextFor(chords: string[], lengthBars: number): string {
  const [c1 = '', c2 = '', c3 = '', c4 = ''] = chords;
  if (lengthBars >= 4) return `| ${chords.join(' | ')} |`;
  if (lengthBars === 3) return `| ${c1} | ${c2} | ${c3} ${c4} |`;
  if (lengthBars === 2) return `| ${c1} ${c2} | ${c3} ${c4} |`;
  return `| ${c1} ${c2} |`;
}

/** A chord progression and a melody over it, from a seed. */
export function generateIdea(input: IdeaInput): Idea {
  const { key, lengthBars, beatsPerBar, seed } = input;
  const rng = createRng(seed);
  const row = pick(
    rng,
    IDEA_PROGRESSIONS.filter((r) => r.mode === key.mode),
  );
  const chords = row.degrees.map((d) => chordLetter(key, d, row.sevenths === true));
  const chordText = chordTextFor(chords, lengthBars);
  const motifSeed = Math.floor(rng() * 4294967296);
  const notes = generateMotif({ key, chordText, lengthBars, beatsPerBar, seed: motifSeed });
  return { chordText, notes, progression: row.id };
}

/** The chord tones (pitch classes) sounding at `tick`, the loop repeating the progression; the tonic triad where none sounds. */
function chordAt(prog: Progression, span: Tick, tick: Tick, key: Key): number[] {
  const t = span > 0 ? tick % span : 0;
  const hit = prog.events.find((e) => e.start <= t && t < e.start + e.duration);
  if (hit && hit.pitchClasses.length > 0) return hit.pitchClasses;
  return [0, key.mode === 'major' ? 4 : 3, 7].map((n) => (key.tonic + n) % 12);
}

/** The pitch in [LOW, HIGH] with a pitch class in `pcs` that is nearest `target` (a tie goes to the lower one). */
function nearestChordTone(pcs: readonly number[], target: number): Midi {
  let best = LOW;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let p = LOW; p <= HIGH; p++) {
    if (!pcs.includes(p % 12)) continue;
    const dist = Math.abs(p - target);
    if (dist < bestDist) {
      best = p;
      bestDist = dist;
    }
  }
  return best;
}

/** A melody for the whole loop over `chordText` (spec §8.2). Ids are left to the store. */
export function generateMotif(input: MotifInput): Omit<Note, 'id'>[] {
  const { key, chordText, lengthBars, beatsPerBar, seed } = input;
  const rng = createRng(seed);
  const barTicks: Tick = PPQ * beatsPerBar;
  const prog = parseProgression(chordText, { beatsPerBar });
  const span = prog.bars * barTicks;

  const cells = beatsPerBar === 4 ? CELLS_44 : CELLS_34;
  const cellA = pick(rng, cells);
  const repeatA = rng() < 0.5;
  const otherCell = pick(rng, cells);
  const phrase: Cell[] = [cellA, repeatA ? cellA : otherCell];
  const contour = phrase.map((cell) => cell.map(() => pick(rng, STEPS)));

  const scale = scalePitchClasses(key);
  const scaleNotes: Midi[] = [];
  for (let p = LOW; p <= HIGH; p++) if (scale.includes(p % 12)) scaleNotes.push(p);
  const nearestScaleIndex = (pitch: number) =>
    scaleNotes.reduce(
      (best, p, i) => (Math.abs(p - pitch) < Math.abs((scaleNotes[best] ?? 0) - pitch) ? i : best),
      0,
    );

  const notes: Omit<Note, 'id'>[] = [];
  let prev: Midi | null = null;
  for (let bar = 0; bar < lengthBars; bar++) {
    const cell = phrase[bar % 2] ?? cellA;
    for (let i = 0; i < cell.length; i++) {
      const [startEighth, lenEighths] = cell[i] ?? [0, 2];
      const start = bar * barTicks + startEighth * EIGHTH;
      const strong = startEighth === 0 || (beatsPerBar === 4 && startEighth === 4);
      const last = bar === lengthBars - 1 && i === cell.length - 1;
      const step = contour[bar % 2]?.[i] ?? 0;
      const pcs = chordAt(prog, span, start, key);
      let pitch: Midi;
      if (prev === null) pitch = nearestChordTone(pcs, CENTER);
      else if (strong) pitch = nearestChordTone(pcs, prev + 2 * step);
      else if (last) pitch = nearestChordTone(pcs, prev);
      else {
        const idx = nearestScaleIndex(prev) + step;
        pitch = scaleNotes[Math.min(scaleNotes.length - 1, Math.max(0, idx))] ?? prev;
      }
      notes.push({
        pitch,
        start,
        duration: lenEighths * EIGHTH,
        velocity: startEighth === 0 ? 100 : 90,
      });
      prev = pitch;
    }
  }
  return notes;
}
