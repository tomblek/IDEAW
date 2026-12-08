// Pure text edits for the chord picker (D-022). The picker never stores anything but text (D-006), so
// every click becomes one of these splices followed by `setChordText`. Key independent (D-019).

export type Src = readonly [number, number];

const stripComments = (text: string) => text.replace(/\/\/.*$/gm, '');

/** Bar mode (spec §2): the text contains a `|` outside comments. */
export function isBarMode(text: string): boolean {
  return stripComments(text).includes('|');
}

/** The whitespace to put before an appended token so it neither merges with the text nor hides in a comment. */
function separator(text: string): string {
  if (text === '' || /\s$/.test(text)) return '';
  const lastLine = text.slice(text.lastIndexOf('\n') + 1);
  return lastLine.includes('//') ? '\n' : ' ';
}

/** Adds a chord at the end: one more bar in free mode, and a new `| chord |` bar in bar mode. */
export function appendChord(text: string, symbol: string): string {
  if (text.trim() === '') return symbol;
  const sep = separator(text);
  if (!isBarMode(text)) return `${text}${sep}${symbol}`;
  const closed = stripComments(text).trimEnd().endsWith('|');
  return `${text}${sep}${closed ? '' : '| '}${symbol} |`;
}

/** Replaces the chord token at `src`; any holds after it stay. */
export function replaceChord(text: string, src: Src, symbol: string): string {
  return text.slice(0, src[0]) + symbol + text.slice(src[1]);
}

/** Cuts a range out and tidies the gap: no double spaces, no empty bar left behind. */
function cut(text: string, [from, to]: Src): string {
  const left = text.slice(0, from).replace(/[ \t]+$/, '');
  let right = text.slice(to).replace(/^[ \t]+/, '');
  if (left.endsWith('|') && right.startsWith('|')) right = right.slice(1).replace(/^[ \t]+/, '');
  let out: string;
  if (left === '') out = right;
  else if (right === '') out = left;
  else if (left.endsWith('\n') || right.startsWith('\n')) out = left + right;
  else out = `${left} ${right}`;
  return /^[\s|]*$/.test(out) ? '' : out;
}

/** The `-` tokens that extend the chord ending at `end` (they may follow bar lines). */
function holdsAfter(text: string, end: number): Src[] {
  const holds: Src[] = [];
  for (const m of text.slice(end).matchAll(/\/\/[^\n]*|\||[^\s|]+/g)) {
    if (m[0] === '|' || m[0].startsWith('//')) continue;
    if (m[0] !== '-') break;
    holds.push([end + m.index, end + m.index + 1]);
  }
  return holds;
}

/** Removes a chord together with the holds that lengthened it. */
export function removeChord(text: string, src: Src): string {
  let out = text;
  for (const range of [...holdsAfter(text, src[1]).reverse(), src]) out = cut(out, range);
  return out;
}
