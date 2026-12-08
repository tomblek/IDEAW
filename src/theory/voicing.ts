// ChordEvents → notes (spec §6). Deterministic: the same input always gives the same notes.
import { type Midi, type Note, type PitchClass, PPQ, type Tick, type Voicing } from '@/model';
import type { ChordEvent } from './types';

const MAX_UPPER_VOICES = 4;
const BASS_LOW: Midi = 40; // E2; the window is one octave, E2 … D#3
const UPPER_VELOCITY = 85;
const BASS_VELOCITY = 95;
// Spec §6 rule 3 fixes the range at [F3=53, C6=84] for octave 4, i.e. center −11 … center +20.
// It is kept relative to the center so the octave control moves the whole voicing, not just chord 1.
const RANGE_BELOW_CENTER = 11;
const RANGE_ABOVE_CENTER = 20;

const mod12 = (n: number) => ((n % 12) + 12) % 12;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Center pitch of the voicing: E in the voicing's octave (octave 4 → E4 = 64). */
export function centerPitch(voicing: Voicing): Midi {
  return 12 * (voicing.octave + 1) + 4;
}

/** Spec §6 rule 1: the pitch classes that sound above the bass, thinned to at most 4 when there is a bass. */
export function upperPitchClasses(event: ChordEvent, voicing: Voicing): PitchClass[] {
  // A slash bass leaves the upper voices only when it actually plays; with the bass off nothing else would sound it.
  let pcs = [...new Set(event.pitchClasses)];
  if (voicing.bass && event.bass !== null) pcs = pcs.filter((pc) => pc !== event.bass);
  const interval = (pc: PitchClass) => mod12(pc - event.root);
  const drop = (pred: (pc: PitchClass) => boolean) => {
    if (pcs.length > MAX_UPPER_VOICES) pcs = pcs.filter((pc) => !pred(pc));
  };
  drop((pc) => interval(pc) === 7); // the 5th
  if (pcs.some((pc) => interval(pc) === 9)) {
    drop((pc) => interval(pc) === 5); // the 11th, only in 13 chords
  }
  if (voicing.bass) drop((pc) => pc === event.root); // the root, only when the bass plays it
  return pcs;
}

/** Close-position stack: starting at `low`, each next pitch class goes to the nearest pitch above. */
function closeStack(order: PitchClass[], low: Midi): Midi[] {
  const out: Midi[] = [low];
  for (const pc of order.slice(1)) {
    const prev = out.at(-1) ?? low;
    out.push(prev + (mod12(pc - prev) || 12));
  }
  return out;
}

/** Every close-position inversion, in every octave whose lowest note falls in [min, max]. */
function candidates(pcs: PitchClass[], min: Midi, max: Midi): Midi[][] {
  const sorted = [...pcs].sort((a, b) => a - b);
  const result: Midi[][] = [];
  for (let r = 0; r < sorted.length; r++) {
    const order = [...sorted.slice(r), ...sorted.slice(0, r)];
    const first = order[0] ?? 0;
    const start = min + mod12(first - min);
    for (let low = start - 12 * 4; low <= max + 12; low += 12) {
      const voices = closeStack(order, low);
      if (voices.length > 0) result.push(voices);
    }
  }
  return result;
}

const average = (v: Midi[]) => sum(v) / v.length;

/**
 * Cost of moving from one voicing to the next: voices matched in sorted order. If the counts differ, the
 * smaller set is matched to the closest order-preserving subset of the larger (extra voices appear or vanish free).
 */
function moveCost(from: Midi[], to: Midi[]): number {
  const [few, many] = from.length <= to.length ? [from, to] : [to, from];
  // best[i][j]: cheapest way to match the first i of `few` into the first j of `many`.
  const best: number[][] = Array.from({ length: few.length + 1 }, (_, i) =>
    Array.from({ length: many.length + 1 }, () => (i === 0 ? 0 : Number.POSITIVE_INFINITY)),
  );
  for (let i = 1; i <= few.length; i++) {
    for (let j = i; j <= many.length; j++) {
      const skip = best[i]?.[j - 1] ?? Number.POSITIVE_INFINITY;
      const take =
        (best[i - 1]?.[j - 1] ?? Number.POSITIVE_INFINITY) +
        Math.abs((few[i - 1] ?? 0) - (many[j - 1] ?? 0));
      (best[i] as number[])[j] = Math.min(skip, take);
    }
  }
  return best[few.length]?.[many.length] ?? 0;
}

function pickFirst(cands: Midi[][], center: number): Midi[] {
  return pickBy(cands, (v) => [Math.abs(average(v) - center), average(v)]);
}

function pickNext(cands: Midi[][], prev: Midi[], center: number, min: Midi, max: Midi): Midi[] {
  const inRange = cands.filter((v) => (v[0] ?? 0) >= min && (v.at(-1) ?? 0) <= max);
  return pickBy(inRange.length > 0 ? inRange : cands, (v) => [
    moveCost(prev, v),
    Math.abs(average(v) - center),
    average(v),
  ]);
}

/** Smallest key tuple wins; the last key (lower average pitch) makes ties deterministic. */
function pickBy(cands: Midi[][], key: (v: Midi[]) => number[]): Midi[] {
  let best: Midi[] = cands[0] ?? [];
  let bestKey = key(best);
  for (const v of cands) {
    const k = key(v);
    for (let i = 0; i < k.length; i++) {
      const a = k[i] ?? 0;
      const b = bestKey[i] ?? 0;
      if (Math.abs(a - b) < 1e-9) continue;
      if (a < b) {
        best = v;
        bestKey = k;
      }
      break;
    }
  }
  return best;
}

/** Slash bass or root, in the one-octave window [E2, D#3]. */
export function bassPitch(event: ChordEvent): Midi {
  const pc = event.bass ?? event.root;
  return BASS_LOW + mod12(pc - BASS_LOW);
}

const EIGHTH = PPQ / 2;

/** Spec §6 rule 6: the upper voices of one event as notes, shaped by the pattern. */
function patternNotes(
  voices: Midi[],
  start: Tick,
  duration: Tick,
  pattern: Voicing['pattern'],
): Omit<Note, 'id'>[] {
  const note = (pitch: Midi, at: Tick, len: Tick): Omit<Note, 'id'> => ({
    pitch,
    start: at,
    duration: len,
    velocity: UPPER_VELOCITY,
  });
  if (pattern === 'block') return voices.map((p) => note(p, start, duration));
  const out: Omit<Note, 'id'>[] = [];
  const sorted = [...voices].sort((a, b) => a - b);
  for (let i = 0, at = start; at < start + duration; i++, at += EIGHTH) {
    const len = Math.min(EIGHTH, start + duration - at);
    if (pattern === 'pulse-8') for (const p of sorted) out.push(note(p, at, len));
    else if (sorted.length > 0) out.push(note(sorted[i % sorted.length] ?? 0, at, len));
  }
  return out;
}

/** Notes (without ids) for a progression played once; the bass always plays the full event. */
export function voiceProgression(events: ChordEvent[], voicing: Voicing): Omit<Note, 'id'>[] {
  const center = centerPitch(voicing);
  const min = center - RANGE_BELOW_CENTER;
  const max = center + RANGE_ABOVE_CENTER;
  const notes: Omit<Note, 'id'>[] = [];
  let prev: Midi[] | null = null;
  for (const event of events) {
    const pcs = upperPitchClasses(event, voicing);
    let voices: Midi[] = [];
    if (pcs.length > 0) {
      const cands = candidates(pcs, min, max);
      voices = prev ? pickNext(cands, prev, center, min, max) : pickFirst(cands, center);
      prev = voices;
    }
    if (voicing.bass) {
      notes.push({
        pitch: bassPitch(event),
        start: event.start,
        duration: event.duration,
        velocity: BASS_VELOCITY,
      });
    }
    notes.push(...patternNotes(voices, event.start, event.duration, voicing.pattern));
  }
  return notes;
}
