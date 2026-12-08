import type { ReactNode } from 'react';
import styles from './Toggle.module.css';

interface Props {
  pressed: boolean;
  onChange(next: boolean): void;
  /** Visible content, e.g. "M". */
  children: ReactNode;
  /** Accessible name (also the tooltip). */
  label: string;
  /** CSS colour for the "on" state. Defaults to the accent. */
  tone?: string;
  testId?: string;
}

/** A small on/off key, like Mute and Solo on a groovebox. */
export function Toggle({ pressed, onChange, children, label, tone, testId }: Props) {
  return (
    <button
      type="button"
      className={styles.toggle}
      style={tone ? ({ '--tone': tone } as React.CSSProperties) : undefined}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      data-testid={testId}
      onClick={() => onChange(!pressed)}
    >
      {children}
    </button>
  );
}
