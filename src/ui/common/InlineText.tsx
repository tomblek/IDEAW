import { useEffect, useRef, useState } from 'react';
import styles from './InlineText.module.css';

interface Props {
  value: string;
  onCommit(next: string): void;
  /** Accessible name, e.g. "Sketch name". */
  label: string;
  /** `click` for headings like the sketch name, `dblclick` where a click already means "select". */
  editOn?: 'click' | 'dblclick';
  className?: string;
  testId?: string;
}

/** Text that turns into an input on click. Enter or blur commits, Esc cancels. */
export function InlineText({ value, onCommit, label, editOn = 'click', className, testId }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  const finish = (save: boolean) => {
    setEditing(false);
    if (save && draft.trim() !== '' && draft !== value) onCommit(draft);
  };

  if (editing) {
    return (
      <input
        ref={input}
        className={`${styles.input} ${className ?? ''}`}
        value={draft}
        aria-label={label}
        data-testid={testId ? `${testId}-input` : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') finish(true);
          else if (e.key === 'Escape') finish(false);
        }}
      />
    );
  }
  const start = () => {
    setDraft(value);
    setEditing(true);
  };
  return (
    <button
      type="button"
      className={`${styles.text} ${className ?? ''}`}
      title={`${label} (${editOn === 'click' ? 'click' : 'double-click'} to rename)`}
      data-testid={testId}
      onClick={editOn === 'click' ? start : undefined}
      onDoubleClick={editOn === 'dblclick' ? start : undefined}
    >
      {value}
    </button>
  );
}
