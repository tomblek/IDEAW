// Quick switcher (Phase 3): Ctrl/⌘ K opens a filter over the sketchbook; Enter opens the highlighted sketch.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/store';
import { useShortcut } from '@/ui/common';
import styles from './QuickSwitcher.module.css';
import { type SketchMetaView, useSketchbookService } from './service';
import { filterSketches } from './switcher';

export function QuickSwitcher() {
  const service = useSketchbookService();
  const loadSketch = useApp((s) => s.actions.loadSketch);
  const currentId = useApp((s) => s.sketch.id);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [metas, setMetas] = useState<SketchMetaView[]>([]);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useShortcut('mod+k', () => setOpen((o) => !o), { inInput: true });

  useEffect(() => {
    if (!open || !service) return;
    setQuery('');
    setActive(0);
    void service.list().then(setMetas);
    input.current?.focus();
  }, [open, service]);

  const matches = filterSketches(metas, query);

  const choose = async (id: string) => {
    setOpen(false);
    if (!service || id === currentId) return;
    const sketch = await service.load(id);
    if (!sketch) return;
    await service.flush();
    loadSketch(sketch);
    await service.save(sketch);
    await service.setLastOpened(sketch.id);
  };

  if (!open) return null;
  return (
    <div className={styles.backdrop} onPointerDown={() => setOpen(false)}>
      <div
        className={styles.panel}
        role="dialog"
        aria-label="Switch sketch"
        data-testid="quick-switcher"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <input
          ref={input}
          className={styles.input}
          data-testid="switcher-input"
          placeholder="Open sketch…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            // Stopped here so the shell's global keys (Esc blurs, arrows nudge) don't also act.
            if (e.key === 'Escape') {
              e.stopPropagation();
              setOpen(false);
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.stopPropagation();
              e.preventDefault();
              const step = e.key === 'ArrowDown' ? 1 : -1;
              setActive((a) => Math.min(Math.max(a + step, 0), Math.max(matches.length - 1, 0)));
            } else if (e.key === 'Enter') {
              e.stopPropagation();
              const pick = matches[active];
              if (pick) void choose(pick.id);
            }
          }}
        />
        <ul className={styles.list} aria-label="Sketches">
          {matches.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                className={styles.item}
                data-active={i === active}
                aria-current={i === active ? 'true' : undefined}
                data-testid="switcher-item"
                onPointerEnter={() => setActive(i)}
                onClick={() => void choose(m.id)}
              >
                <span className={styles.name}>{m.name}</span>
                <span className={styles.meta}>
                  {m.bpm} BPM{m.id === currentId ? ' · open' : ''}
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
