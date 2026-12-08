import { useRef, useState } from 'react';
import styles from './NumberDrag.module.css';

interface Props {
  value: number;
  min: number;
  max: number;
  onChange(value: number): void;
  /** A drag is one undo step: call the store's beginGesture/endGesture here. */
  onGestureStart?(): void;
  onGestureEnd?(): void;
  /** Small caps caption, e.g. "BPM". It is also the accessible name. */
  label: string;
  /** Pixels of vertical drag per step. */
  pxPerStep?: number;
  testId?: string;
}

const DRAG_THRESHOLD_PX = 3;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A readout you can type into or drag up and down (like a hardware tempo knob). */
export function NumberDrag({
  value,
  min,
  max,
  onChange,
  onGestureStart,
  onGestureEnd,
  label,
  pxPerStep = 3,
  testId,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const drag = useRef<{ y: number; start: number; moved: boolean } | null>(null);

  const commit = () => {
    if (draft === null) return;
    const n = Number(draft);
    if (draft.trim() !== '' && Number.isFinite(n)) onChange(clamp(Math.round(n), min, max));
    setDraft(null);
  };
  const step = (by: number) => onChange(clamp(value + by, min, max));

  return (
    <div
      className={styles.cell}
      onPointerDown={(e) => {
        if (document.activeElement === input.current) return; // already typing: let the caret work
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, start: value, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dy = d.y - e.clientY;
        if (!d.moved) {
          if (Math.abs(dy) < DRAG_THRESHOLD_PX) return;
          d.moved = true;
          onGestureStart?.();
        }
        onChange(clamp(Math.round(d.start + dy / pxPerStep), min, max));
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (d.moved) onGestureEnd?.();
        else input.current?.focus(); // a click, not a drag: edit by typing
      }}
      onPointerCancel={() => {
        if (drag.current?.moved) onGestureEnd?.();
        drag.current = null;
      }}
    >
      <span className={styles.label}>{label}</span>
      <input
        ref={input}
        className={styles.input}
        inputMode="numeric"
        aria-label={label}
        data-testid={testId}
        value={draft ?? String(value)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            setDraft(null);
            step((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1));
          }
        }}
      />
    </div>
  );
}
