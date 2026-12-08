// Chord symbol → pitch classes (spec §3). The only place that talks to `tonal` about chords (D-005).
import { Chord } from 'tonal';
import type { PitchClass } from '@/model';

/** What you type → the `tonal` chord type it resolves to. Quality letters are case-sensitive. */
const ALIASES: Record<string, string> = {};
function alias(tonalType: string, ...typed: string[]) {
  for (const t of typed) ALIASES[t] = tonalType;
}
alias('M', '', 'maj', 'M');
alias('m', 'm', 'min', '-');
alias('dim', 'dim', '°', 'o');
alias('aug', 'aug', '+');
alias('5', '5');
alias('sus2', 'sus2');
alias('sus4', 'sus4', 'sus');
alias('6', '6');
alias('m6', 'm6');
alias('69', '69');
alias('7', '7');
alias('maj7', 'maj7', 'M7', 'Δ', 'Δ7', 'ma7');
alias('m7', 'm7', 'min7', '-7');
alias('mMaj7', 'mMaj7', 'm(maj7)', '-Δ7');
alias('m7b5', 'm7b5', 'ø', 'ø7', '-7b5');
alias('dim7', 'dim7', '°7', 'o7');
alias('7sus4', '7sus4', '7sus');
alias('add9', 'add9', 'add2');
alias('madd9', 'madd9');
for (const t of ['9', 'maj9', 'm9', '11', 'm11', '13', 'maj13', 'm13']) alias(t, t);
for (const t of ['7b9', '7#9', '7#11', '7b5', '7#5', 'aug7', '7alt']) alias(t, t);

const ACCIDENTAL: Record<string, number> = { '#': 1, '♯': 1, b: -1, '♭': -1 };
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE = /^([A-Ga-g])([#b♯♭]?)$/;

const mod12 = (n: number): PitchClass => ((n % 12) + 12) % 12;

/** "c#", "Bb", "e♭" → { pc, name } with the letter upper-cased and the accidental as # or b; null if not a note. */
export function parseNoteName(text: string): { pc: PitchClass; name: string } | null {
  const m = NOTE.exec(text);
  if (!m) return null;
  const letter = (m[1] ?? '').toUpperCase();
  const acc = m[2] ?? '';
  const pc = mod12((LETTER[letter] ?? 0) + (ACCIDENTAL[acc] ?? 0));
  const shown = acc === '♯' ? '#' : acc === '♭' ? 'b' : acc;
  return { pc, name: letter + shown };
}

/** Semitone intervals above the root for each quality, computed once from `tonal`. */
const intervalCache = new Map<string, number[] | null>();
function qualityIntervals(tonalType: string): number[] | null {
  let hit = intervalCache.get(tonalType);
  if (hit === undefined) {
    const chord = Chord.get(`C${tonalType}`);
    hit = chord.empty ? null : [...new Set(chord.intervals.map(semitones))];
    intervalCache.set(tonalType, hit);
  }
  return hit;
}

const SEMITONES: Record<string, number> = {
  '1P': 0,
  '2m': 1,
  '2M': 2,
  '2A': 3,
  '3d': 2,
  '3m': 3,
  '3M': 4,
  '4P': 5,
  '4A': 6,
  '5d': 6,
  '5P': 7,
  '5A': 8,
  '6m': 8,
  '6M': 9,
  '7d': 9,
  '7m': 10,
  '7M': 11,
  '9m': 1,
  '9M': 2,
  '9A': 3,
  '11P': 5,
  '11A': 6,
  '13m': 8,
  '13M': 9,
};
function semitones(interval: string): number {
  const n = SEMITONES[interval];
  if (n === undefined) throw new Error(`theory: unmapped interval ${interval}`);
  return n;
}

export interface ParsedSymbol {
  /** Normalized for display: root and bass letters upper-case, ♯/♭ as #/b, the quality as typed. */
  symbol: string;
  root: PitchClass;
  bass: PitchClass | null;
  /** Chord tones, root first, in the stacking order of the quality (1 3 5 7 9 …). The slash bass is not added (voicing handles it). */
  pitchClasses: PitchClass[];
}

/** Parses one chord token; null when the root, quality or bass is unknown. Never throws. */
export function parseChordSymbol(token: string): ParsedSymbol | null {
  const m = /^([A-Ga-g][#b♯♭]?)(.*)$/.exec(token);
  if (!m) return null;
  const root = parseNoteName(m[1] ?? '');
  if (!root) return null;
  const rest = m[2] ?? '';
  const slash = rest.indexOf('/');
  const quality = slash < 0 ? rest : rest.slice(0, slash);
  let bass: { pc: PitchClass; name: string } | null = null;
  if (slash >= 0) {
    bass = parseNoteName(rest.slice(slash + 1));
    if (!bass) return null;
  }
  const tonalType = Object.hasOwn(ALIASES, quality) ? ALIASES[quality] : undefined;
  const intervals = tonalType === undefined ? null : qualityIntervals(tonalType);
  if (!intervals) return null;
  return {
    symbol: root.name + quality + (bass ? `/${bass.name}` : ''),
    root: root.pc,
    bass: bass?.pc ?? null,
    pitchClasses: intervals.map((i) => mod12(root.pc + i)),
  };
}
