// Chord text → ChordEvents (docs/specs/chord-text.md §1–§3, §5). Never throws: a bad token becomes a rest + an error.
import { PPQ, type Tick } from '@/model';
import { parseChordSymbol } from './chordSymbol';
import type { ChordEvent, ParseError, Progression } from './types';

const MAX_SLOTS_PER_BAR = 16;
const REST = /^(?:_|n\.?c\.?)$/i;
/** A `?` slot asks for suggestions (stream H); until it is filled it sounds as a rest. */
const PLACEHOLDER = '?';

export interface Token {
  text: string;
  src: [number, number];
}
export type Item = { bar: true } | { bar: false; token: Token };

/** Whitespace-separated tokens; `|` is always its own token; `//` starts a comment to end of line. */
export function tokenize(text: string): Item[] {
  const items: Item[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i] ?? '';
    if (/\s/.test(ch)) {
      i++;
    } else if (ch === '|') {
      items.push({ bar: true });
      i++;
    } else if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else {
      const from = i;
      while (i < text.length && !/[\s|]/.test(text[i] ?? '')) i++;
      items.push({ bar: false, token: { text: text.slice(from, i), src: [from, i] } });
    }
  }
  return items;
}

/** Splits into bars: in free mode every token is its own bar, in bar mode `|` separates and empty bars vanish. */
function splitBars(items: Item[]): Token[][] {
  if (!items.some((it) => it.bar)) {
    return items.flatMap((it) => (it.bar ? [] : [[it.token]]));
  }
  const bars: Token[][] = [];
  let current: Token[] = [];
  for (const it of items) {
    if (it.bar) {
      if (current.length > 0) bars.push(current);
      current = [];
    } else {
      current.push(it.token);
    }
  }
  if (current.length > 0) bars.push(current);
  return bars;
}

/** Character ranges of the `?` slots (not inside comments or longer tokens). */
export function placeholders(text: string): Array<[number, number]> {
  return tokenize(text).flatMap((it) =>
    !it.bar && it.token.text === PLACEHOLDER ? [it.token.src] : [],
  );
}

export function parseProgression(text: string, ctx: { beatsPerBar: 3 | 4 }): Progression {
  const ticksPerBar = PPQ * ctx.beatsPerBar;
  const bars = splitBars(tokenize(text));
  const events: ChordEvent[] = [];
  const errors: ParseError[] = [];
  /** The event a `-` would extend: the last slot's event, or null after a rest or error. */
  let open: ChordEvent | null = null;

  bars.forEach((bar, barIndex) => {
    const barStart = barIndex * ticksPerBar;
    const barEnd = barStart + ticksPerBar;

    if (bar.length === 1 && bar[0]?.text === '%') {
      const prev = barIndex - 1;
      if (prev < 0) {
        errors.push({ message: '"%" needs a previous bar', src: bar[0].src });
        open = null;
        return;
      }
      // Copy the previous bar's window of the timeline, including any chord held into it.
      const from = prev * ticksPerBar;
      const copies: ChordEvent[] = [];
      for (const e of events) {
        const end = e.start + e.duration;
        if (end <= from || e.start >= barStart) continue;
        const start = Math.max(e.start, from);
        copies.push({
          ...e,
          pitchClasses: [...e.pitchClasses],
          start: start + ticksPerBar,
          duration: Math.min(end, barStart) - start,
        });
      }
      events.push(...copies);
      const last = copies.at(-1);
      open = last && last.start + last.duration === barEnd ? last : null;
      return;
    }

    let tokens = bar;
    if (tokens.length > MAX_SLOTS_PER_BAR) {
      const extra = tokens.slice(MAX_SLOTS_PER_BAR);
      errors.push({
        message: `Too many chords in one bar (max ${MAX_SLOTS_PER_BAR})`,
        src: [extra[0]?.src[0] ?? 0, extra.at(-1)?.src[1] ?? 0],
      });
      tokens = tokens.slice(0, MAX_SLOTS_PER_BAR);
    }

    tokens.forEach((token, i) => {
      const slotStart: Tick = barStart + Math.round((i * ticksPerBar) / tokens.length);
      const slotEnd: Tick = barStart + Math.round(((i + 1) * ticksPerBar) / tokens.length);
      if (token.text === '-') {
        if (open) open.duration = slotEnd - open.start;
        return;
      }
      if (REST.test(token.text) || token.text === PLACEHOLDER) {
        open = null;
        return;
      }
      if (token.text === '%') {
        errors.push({ message: '"%" must be alone in its bar', src: token.src });
        open = null;
        return;
      }
      const parsed = parseChordSymbol(token.text);
      if (!parsed) {
        errors.push({ message: `Unknown chord "${token.text}"`, src: token.src });
        open = null;
        return;
      }
      const event: ChordEvent = {
        ...parsed,
        start: slotStart,
        duration: slotEnd - slotStart,
        src: token.src,
      };
      events.push(event);
      open = event;
    });
  });

  return { events, bars: bars.length, errors };
}
