import { useEffect, useMemo, useRef, useState } from 'react';
import { pitchClassName } from '@/theory';
import { filterSketches } from './format';
import styles from './QuickSwitcher.module.css';
import type { SketchMetaView } from './service';

interface Props {
  /** Fresh list of stored sketches, read when the overlay opens. */
  load(): Promise<SketchMetaView[]>;
  currentId: string;
  onPick(id: string): void;
  onClose(): void;
}

/** Ctrl/⌘ K overlay: type to filter by name, ↑↓ to move, Enter to open, Esc to close. */
export function QuickSwitcher({ load, currentId, onPick, onClose }: Props) {
  const [metas, setMetas] = useState<SketchMetaView[]>([]);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const matches = useMemo(() => filterSketches(metas, query), [metas, query]);

  useEffect(() => {
    let live = true;
    void load().then((m) => live && setMetas(m));
    return () => {
      live = false;
    };
  }, [load]);

  const active = Math.min(index, Math.max(0, matches.length - 1));
  const pick = (id: string | undefined) => {
    if (id) onPick(id);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Esc closes (handled on the input); the backdrop click is a mouse extra
    <div
      className={styles.backdrop}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-testid="switcher-backdrop"
    >
      <div className={styles.box} role="dialog" aria-label="Switch sketch" data-testid="switcher">
        <input
          ref={input}
          className={styles.input}
          aria-label="Find a sketch"
          placeholder="Switch to sketch…"
          value={query}
          // biome-ignore lint/a11y/noAutofocus: the overlay exists because the user pressed the shortcut
          autoFocus
          data-testid="switcher-input"
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            e.stopPropagation(); // typing must not trigger app shortcuts
            if (e.key === 'Escape') {
              e.preventDefault();
              onClose();
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setIndex(Math.min(active + 1, matches.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setIndex(Math.max(active - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              pick(matches[active]?.id);
            }
          }}
        />
        <ul className={styles.list} data-testid="switcher-list">
          {matches.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                tabIndex={-1}
                className={`${styles.item} ${i === active ? styles.active : ''}`}
                data-testid="switcher-item"
                data-active={i === active}
                onMouseMove={() => setIndex(i)}
                onClick={() => pick(m.id)}
              >
                <span className={styles.name}>
                  {m.name}
                  {m.id === currentId ? ' · open' : ''}
                </span>
                <span className={styles.meta}>
                  {pitchClassName(m.key.tonic)} {m.key.mode} · {m.bpm} BPM
                </span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className={styles.empty}>No sketch matches</li>}
        </ul>
      </div>
    </div>
  );
}
