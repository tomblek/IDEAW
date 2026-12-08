import styles from './Select.module.css';

interface Props<T extends string | number> {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange(value: T): void;
  label: string;
  compact?: boolean;
  testId?: string;
}

/** A native <select> (free keyboard and a11y) in the groovebox skin. */
export function Select<T extends string | number>({
  value,
  options,
  onChange,
  label,
  compact,
  testId,
}: Props<T>) {
  return (
    <select
      className={`${styles.select} ${compact ? styles.compact : ''}`}
      value={String(value)}
      aria-label={label}
      title={label}
      data-testid={testId}
      onChange={(e) => {
        const picked = options.find((o) => String(o.value) === e.target.value);
        if (picked) onChange(picked.value);
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
