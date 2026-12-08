import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary` is the one filled button per region (Play). */
  variant?: 'default' | 'primary';
  /** Toggle look for on/off buttons. Also sets aria-pressed. */
  pressed?: boolean;
}

export function Button({
  variant = 'default',
  pressed,
  className,
  type = 'button',
  ...rest
}: Props) {
  const cls = [styles.button, variant === 'primary' ? styles.primary : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={cls} aria-pressed={pressed} {...rest} />;
}
