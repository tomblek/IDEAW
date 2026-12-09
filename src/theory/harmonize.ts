// Chords from a melody (Phase 3): pick a chord per half bar (per bar in 3/4) that fits the melody notes there.
// Rule-based, not a harmony engine. Pure and deterministic: the same seed gives the same chords, so the UI can
// reroll by stepping the seed. Seed 0 is the plain best fit; other seeds add seeded noise to the scores.
import type { Key, Note, PitchClass, Tick } from '@/model';
import { PPQ } from '@/model';
import { pitchClassName, scalePitchClasses } from './scales';
import { AFTER_MAJOR, AFTER_MINOR } from './suggest';

export interface HarmonizeRequest {
  /** The melody; only the parts inside the bar range count. */
  notes: ReadonlyArray<Pick<Note, 'pitch' | 'start' | 'duration'>>;
  key: Key;
  beatsPerBar: 3 | 4;
  /** Bars [fromBar, toBar), zero-based. */
  fromBar: number;
  toBar: number;
  /** Root of the chord sounding just before the range, so the first new chord follows on from it. */
  prevRoot?: PitchClass | null;
  /** 0 = best fit; any other integer is a different, still fitting, take. */
  seed?: number;
}

interface Candidate {
  symbol: string;
  root: PitchClass;
  pcs: ReadonlySet<PitchClass>;
  /** Scale degree of the root for diatonic chords, else -1. */
  degree: number;
  /** Small price for colour: 7ths and borrowed chords only win when the melody asks for them. */
  cost: number;
  kind: 'triad' | 'seventh' | 'borrowed';
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;

const TRIAD_QUALITY: Record<string, string> = { '4,7': '', '3,7': 'm', '3,6': 'dim' };
const SEVENTH_QUALITY: Record<string, string> = {
  '4,7,11': 'maj7',
  '4,7,10': '7',
  '3,7,10': 'm7',
  '3,6,10': 'm7b5',
};

function chord(
  root: PitchClass,
  intervals: number[],
  quality: string,
): Omit<Candidate, 'degree' | 'cost' | 'kind'> {
  return {
    symbol: pitchClassName(root) + quality,
    root,
    pcs: new Set(intervals.map((i) => mod12(root + i))),
  };
}

/** The chords the harmonizer may choose from, in this key. */
export function harmonyCandidates(key: Key): Candidate[] {
  const scale = scalePitchClasses(key);
  const out: Candidate[] = [];
  scale.forEach((root, degree) => {
    const iv = [2, 4, 6].map((s) => mod12((scale[(degree + s) % 7] ?? 0) - root));
    const triad = TRIAD_QUALITY[`${iv[0]},${iv[1]}`];
    // Diminished triads are a weak sound on their own: they need the melody to ask for them.
    if (triad !== undefined)
      out.push({
        ...chord(root, [0, iv[0] ?? 0, iv[1] ?? 0], triad),
        degree,
        cost: triad === 'dim' ? 0.25 : 0,
        kind: 'triad',
      });
    const seventh = SEVENTH_QUALITY[iv.join(',')];
    if (seventh !== undefined)
      out.push({ ...chord(root, [0, ...iv], seventh), degree, cost: 0.12, kind: 'seventh' });
  });
  const t = key.tonic;
  const borrowed =
    key.mode === 'major'
      ? [
          chord(mod12(t + 5), [0, 3, 7], 'm'), // iv
          chord(mod12(t + 10), [0, 4, 7], ''), // bVII
          chord(mod12(t + 2), [0, 4, 7, 10], '7'), // V7/V
          chord(mod12(t + 4), [0, 4, 7, 10], '7'), // V7/vi
        ]
      : [
          chord(mod12(t + 7), [0, 4, 7], ''), // V (harmonic minor)
          chord(mod12(t + 7), [0, 4, 7, 10], '7'), // V7
          chord(mod12(t + 5), [0, 4, 7], ''), // IV (dorian)
        ];
  for (const b of borrowed) out.push({ ...b, degree: -1, cost: 0.35, kind: 'borrowed' });
  return out;
}

/** mulberry32: a small seeded PRNG, so a seed always gives the same take. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Weight of each pitch class in [from, to): sounding time in beats, with a boost for notes that start on the
 * unit's downbeat (they define the harmony most) and on any beat. Normalized to sum 1; empty when silent.
 */
function pitchWeights(
  notes: HarmonizeRequest['notes'],
  from: Tick,
  to: Tick,
): Map<PitchClass, number> {
  const w = new Map<PitchClass, number>();
  let total = 0;
  for (const n of notes) {
    const overlap = Math.min(to, n.start + n.duration) - Math.max(from, n.start);
    if (overlap <= 0) continue;
    let weight = overlap / PPQ;
    if (n.start <= from) weight *= 1.5;
    else if ((n.start - from) % PPQ === 0) weight *= 1.2;
    const pc = mod12(n.pitch);
    w.set(pc, (w.get(pc) ?? 0) + weight);
    total += weight;
  }
  if (total > 0) for (const [pc, v] of w) w.set(pc, v / total);
  return w;
}

/** How well the chord explains the melody in one unit: chord tones score, non-chord tones cost. */
function fitScore(
  c: Candidate,
  weights: Map<PitchClass, number>,
  scale: ReadonlySet<PitchClass>,
): number {
  let s = 0;
  let top: PitchClass | null = null;
  let topW = 0;
  for (const [pc, w] of weights) {
    s += w * (c.pcs.has(pc) ? 1 : scale.has(pc) ? -0.5 : -1.2);
    if (w > topW) {
      topW = w;
      top = pc;
    }
  }
  if (top !== null && top === c.root) s += 0.1;
  return s;
}

/** Common-practice motion: the AFTER tables (as in `suggestNext`), plus falling fifths. */
function motion(prevRoot: PitchClass, c: Candidate, key: Key, scale: PitchClass[]): number {
  let s = 0;
  const prevDegree = scale.indexOf(prevRoot);
  const table = key.mode === 'major' ? AFTER_MAJOR : AFTER_MINOR;
  const next = prevDegree >= 0 ? table[prevDegree] : undefined;
  const rank = next && c.degree >= 0 ? next.indexOf(c.degree) : -1;
  if (rank >= 0) s += [0.15, 0.1, 0.05][rank] ?? 0;
  if (mod12(c.root - prevRoot) === 5) s += 0.12; // down a fifth: V → I, ii → V, V7/V → V
  return s;
}

/** Gumbel noise: adding it to scores and taking the best is sampling from a softmax. */
const gumbel = (random: () => number) =>
  -Math.log(-Math.log(Math.min(1 - 1e-9, Math.max(1e-9, random()))));

/**
 * One entry per bar in [fromBar, toBar): a chord symbol, or two (`"F G"`) when the harmony changes halfway
 * through a 4/4 bar. Letter names only (D-019), so the result can go straight into the chord text.
 */
export function harmonizeMelody(req: HarmonizeRequest): string[] {
  const { key, beatsPerBar, fromBar, toBar } = req;
  const bars = Math.max(0, toBar - fromBar);
  if (bars === 0) return [];
  const seed = Math.trunc(req.seed ?? 0);
  const random = seededRandom(seed * 7919 + 17);
  const noisy = seed !== 0;

  const scale = scalePitchClasses(key);
  const inScale = new Set(scale);
  const candidates = harmonyCandidates(key);
  const perBar = beatsPerBar === 4 ? 2 : 1;
  const barTicks = beatsPerBar * PPQ;
  const unitTicks = barTicks / perBar;
  const units = bars * perBar;

  // Each take has its own taste: how readily it changes chord mid-bar, and how much it likes 7ths.
  const splitCost = noisy ? 0.3 + random() * 0.35 : 0.35;
  const seventhCost = noisy ? 0.05 + random() * 0.2 : 0.12;
  const temperature = 0.25;
  const costOf = (c: Candidate) => (c.kind === 'seventh' ? seventhCost : c.cost);

  // The noise is drawn per bar and shared by its halves, so a take changes chord mid-bar only when the
  // melody does; a little per-half noise keeps a split possible.
  const local: number[][] = [];
  let barNoise: number[] = [];
  for (let u = 0; u < units; u++) {
    if (u % perBar === 0)
      barNoise = candidates.map(() => (noisy ? temperature * gumbel(random) : 0));
    const from = fromBar * barTicks + u * unitTicks;
    const weights = pitchWeights(req.notes, from, from + unitTicks);
    local.push(
      candidates.map(
        (c, i) =>
          fitScore(c, weights, inScale) -
          costOf(c) +
          (barNoise[i] ?? 0) +
          (noisy ? 0.05 * gumbel(random) : 0),
      ),
    );
  }

  const prevRoot = req.prevRoot ?? null;
  const transition = (a: number, b: number, atBarLine: boolean): number => {
    if (a === b) return atBarLine ? -0.1 : 0;
    const ca = candidates[a];
    const cb = candidates[b];
    if (!ca || !cb) return 0;
    return (atBarLine ? 0 : -splitCost) + motion(ca.root, cb, key, scale);
  };

  // Viterbi over the units: best total score ending in each candidate.
  const n = candidates.length;
  let score = candidates.map((c, i) => {
    let s = local[0]?.[i] ?? 0;
    if (prevRoot !== null) s += motion(prevRoot, c, key, scale);
    else if (fromBar === 0 && c.degree === 0) s += 0.25; // a loop likes to start on the tonic
    return s;
  });
  const back: number[][] = [];
  for (let u = 1; u < units; u++) {
    const atBarLine = u % perBar === 0;
    const next: number[] = new Array(n).fill(Number.NEGATIVE_INFINITY);
    const from: number[] = new Array(n).fill(0);
    for (let b = 0; b < n; b++) {
      for (let a = 0; a < n; a++) {
        const s = (score[a] ?? 0) + transition(a, b, atBarLine);
        if (s > (next[b] ?? Number.NEGATIVE_INFINITY)) {
          next[b] = s;
          from[b] = a;
        }
      }
      next[b] = (next[b] ?? 0) + (local[u]?.[b] ?? 0);
    }
    back.push(from);
    score = next;
  }
  let best = 0;
  for (let i = 1; i < n; i++) if ((score[i] ?? 0) > (score[best] ?? 0)) best = i;
  const path = [best];
  for (let u = back.length - 1; u >= 0; u--) path.unshift(back[u]?.[path[0] ?? 0] ?? 0);

  const out: string[] = [];
  for (let b = 0; b < bars; b++) {
    const ids = path.slice(b * perBar, (b + 1) * perBar);
    const symbols = ids.map((i) => candidates[i]?.symbol ?? 'C');
    out.push(symbols.every((s) => s === symbols[0]) ? (symbols[0] ?? 'C') : symbols.join(' '));
  }
  return out;
}
