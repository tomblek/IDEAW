// Writing whole bars into chord text (Phase 3, "Chords from melody"). Pure text edits, key independent (D-019).
import { type Item, type Token, tokenize } from './parser';

function barsOf(items: Item[]): Token[][] {
  const bars: Token[][] = [];
  let current: Token[] = [];
  for (const it of items) {
    if (it.bar) {
      if (current.length > 0) bars.push(current);
      current = [];
    } else current.push(it.token);
  }
  if (current.length > 0) bars.push(current);
  return bars;
}

/**
 * Replace bars [fromBar, fromBar + content.length) of the chord text with `content` (one string per bar, e.g.
 * `"Am"` or `"F G"`). Other bars keep their text. In bar mode the edit is a splice, so comments and layout outside
 * the range survive. Free-mode text is first rewritten into bar mode (one token per bar, as it already sounds).
 *
 * When the range reaches past the progression, the progression is first repeated to `loopBars` (the loop length),
 * because that is what the loop plays there; bars before the range that don't exist yet become rests (`_`).
 */
export function spliceBars(
  text: string,
  fromBar: number,
  content: readonly string[],
  loopBars: number,
): string {
  const items = tokenize(text);
  const barMode = items.some((it) => it.bar);
  const bars = barMode ? barsOf(items) : items.flatMap((it) => (it.bar ? [] : [[it.token]]));
  const n = bars.length;
  const end = fromBar + content.length;
  const target = end > n ? Math.max(end, loopBars) : n;
  const original = (k: number) =>
    n === 0 ? '_' : (bars[k % n] ?? []).map((t) => t.text).join(' ');
  const wanted = (k: number) =>
    k >= fromBar && k < end ? (content[k - fromBar] ?? '_') : original(k);

  if (!barMode) {
    return `| ${Array.from({ length: target }, (_, k) => wanted(k)).join(' | ')} |`;
  }

  // Splice the bars that exist, from the end so earlier ranges stay valid.
  let out = text;
  for (let k = Math.min(n, end) - 1; k >= fromBar; k--) {
    const bar = bars[k];
    const first = bar?.[0];
    const last = bar?.at(-1);
    if (!first || !last) continue;
    out = out.slice(0, first.src[0]) + wanted(k) + out.slice(last.src[1]);
  }
  if (target === n) return out;

  // Append the rest as new bars.
  const added = Array.from({ length: target - n }, (_, i) => wanted(n + i)).join(' | ');
  const trimmed = out.trimEnd();
  const lastLine = trimmed.slice(trimmed.lastIndexOf('\n') + 1);
  const sep = lastLine.includes('//') ? '\n' : trimmed === '' ? '' : ' ';
  const closed = tokenize(trimmed).at(-1)?.bar ?? false;
  return `${trimmed}${sep}${closed ? '' : '| '}${added} |`;
}
