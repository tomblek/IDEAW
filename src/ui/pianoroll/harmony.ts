// "Chords from melody" (Phase 3): which bars to harmonize and the context around them. Pure, no React.
import { type Note, type PitchClass, PPQ, type Tick } from '@/model';
import { parseProgression } from '@/theory';

export type BarRange = readonly [number, number]; // [from, to), zero-based bars

/**
 * The bars to harmonize: the bar strip's range if there is one, else the bars the selected notes touch,
 * clamped to the loop. Null when there is nothing to work on.
 */
export function harmonyRange(
  bars: BarRange | null,
  selected: readonly Pick<Note, 'start' | 'duration'>[],
  beatsPerBar: number,
  loopBars: number,
): BarRange | null {
  if (bars) {
    const from = Math.max(0, bars[0]);
    const to = Math.min(loopBars, bars[1]);
    return to > from ? [from, to] : null;
  }
  if (selected.length === 0) return null;
  const barTicks = beatsPerBar * PPQ;
  const from = Math.floor(Math.min(...selected.map((n) => n.start)) / barTicks);
  const lastEnd = Math.max(...selected.map((n) => n.start + n.duration));
  const to = Math.min(loopBars, Math.ceil(lastEnd / barTicks));
  return to > from ? [from, to] : null;
}

/** The bar strip's range while dragging from `anchor` to `bar`, inside the loop. */
export function dragRange(anchor: number, bar: number, loopBars: number): BarRange {
  const a = Math.min(Math.max(0, anchor), loopBars - 1);
  const b = Math.min(Math.max(0, bar), loopBars - 1);
  return [Math.min(a, b), Math.max(a, b) + 1];
}

/**
 * Root of the chord sounding just before bar `fromBar` (the progression loops), or null at the start of the
 * loop or when nothing sounds there. Lets the first new chord follow on from the old one.
 */
export function rootBefore(text: string, beatsPerBar: 3 | 4, fromBar: number): PitchClass | null {
  if (fromBar <= 0) return null;
  const { events, bars } = parseProgression(text, { beatsPerBar });
  const span = bars * beatsPerBar * PPQ;
  if (span <= 0) return null;
  const t: Tick = (fromBar * beatsPerBar * PPQ - 1) % span;
  return events.find((e) => e.start <= t && t < e.start + e.duration)?.root ?? null;
}

/** A fingerprint of the melody inside the range: rerolls start over (seed 0) when it changes. */
export function melodySignature(
  notes: readonly Pick<Note, 'pitch' | 'start' | 'duration'>[],
  range: BarRange,
  beatsPerBar: number,
): string {
  const barTicks = beatsPerBar * PPQ;
  const from = range[0] * barTicks;
  const to = range[1] * barTicks;
  return notes
    .filter((n) => n.start < to && n.start + n.duration > from)
    .map((n) => `${n.pitch}@${n.start}+${n.duration}`)
    .sort()
    .join(',');
}
