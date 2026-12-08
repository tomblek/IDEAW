import { type RefObject, useLayoutEffect, useRef } from 'react';
import type { ParseError } from '@/theory';
import styles from './ChordLane.module.css';

interface Props {
  text: string;
  errors: ParseError[];
  /** Character range of the selected chord block, highlighted in the text. */
  selected: readonly [number, number] | null;
  onChange(text: string): void;
  /** The caret position, reported on every move (the lane uses it to find the `?` slot being edited). */
  onCaret?(pos: number): void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

/** Splits the text at every error/selection boundary so each piece can carry its own style. */
function segments(text: string, errors: ParseError[], selected: Props['selected']) {
  const cuts = new Set([0, text.length]);
  for (const e of errors) for (const c of e.src) cuts.add(c);
  if (selected) for (const c of selected) cuts.add(c);
  const points = [...cuts].filter((c) => c >= 0 && c <= text.length).sort((a, b) => a - b);
  return points.slice(0, -1).map((from, i) => {
    const to = points[i + 1] ?? text.length;
    const error = errors.find((e) => e.src[0] <= from && to <= e.src[1]);
    const sel = selected !== null && selected[0] <= from && to <= selected[1];
    return { from, text: text.slice(from, to), error, sel };
  });
}

/**
 * A textarea with a same-font mirror behind it. The mirror draws the wavy error underlines and the
 * selected-chord highlight; hovering an error shows its message as the textarea's tooltip.
 */
export function ChordText({ text, errors, selected, onChange, onCaret, inputRef }: Props) {
  const mirror = useRef<HTMLDivElement>(null);
  const rows = Math.min(6, Math.max(1, text.split('\n').length));

  // The mirror is positioned by the same layout as the textarea; keep scroll in step when it overflows.
  useLayoutEffect(() => {
    if (mirror.current && inputRef.current) mirror.current.scrollTop = inputRef.current.scrollTop;
  });

  function hover(e: React.MouseEvent<HTMLTextAreaElement>) {
    const marks = mirror.current?.querySelectorAll<HTMLElement>('[data-error]') ?? [];
    let message = '';
    for (const m of marks) {
      const r = m.getBoundingClientRect();
      if (
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      ) {
        message = m.dataset.error ?? '';
        break;
      }
    }
    e.currentTarget.title = message;
  }

  return (
    <div className={styles.field}>
      <div ref={mirror} className={styles.mirror} aria-hidden="true">
        {segments(text, errors, selected).map((s) => (
          <span
            key={s.from}
            data-error={s.error?.message}
            className={[s.error ? styles.err : '', s.sel ? styles.sel : ''].join(' ')}
          >
            {s.text}
          </span>
        ))}
        {'\n'}
      </div>
      <textarea
        ref={inputRef}
        className={styles.input}
        data-testid="chord-input"
        aria-label="Chord text"
        rows={rows}
        spellCheck={false}
        value={text}
        onMouseMove={hover}
        onScroll={(e) => {
          if (mirror.current) mirror.current.scrollTop = e.currentTarget.scrollTop;
        }}
        onChange={(e) => {
          onChange(e.target.value);
          onCaret?.(e.target.selectionStart);
        }}
        onSelect={(e) => onCaret?.(e.currentTarget.selectionStart)}
      />
    </div>
  );
}
