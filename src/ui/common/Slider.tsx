import { type CSSProperties, useCallback } from 'react';
import styles from './Slider.module.css';

interface Props {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange(value: number): void;
  /** A drag is one undo step: call the store's beginGesture/endGesture here. */
  onGestureStart?(): void;
  onGestureEnd?(): void;
  label: string;
  tone?: string;
  testId?: string;
}

export function Slider({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  onGestureStart,
  onGestureEnd,
  label,
  tone,
  testId,
}: Props) {
  const onPointerDown = useCallback(() => {
    onGestureStart?.();
    const end = () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      onGestureEnd?.();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }, [onGestureStart, onGestureEnd]);

  const fill = `${((value - min) / (max - min)) * 100}%`;
  return (
    <input
      type="range"
      className={styles.slider}
      style={{ '--fill': fill, ...(tone ? { '--tone': tone } : {}) } as CSSProperties}
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      title={label}
      data-testid={testId}
      onPointerDown={onPointerDown}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}
