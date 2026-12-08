// Export menu (stream F): MIDI, WAV (1/2/4 loops), chord text to the clipboard. Opens with Ctrl/⌘ E.
import { useEffect, useRef, useState } from 'react';
import {
  copyChordText,
  copyText,
  downloadMidi,
  downloadWav,
  shareUrl,
  WAV_LOOP_OPTIONS,
} from '@/io';
import { useApp } from '@/store';
import { Button, useEngine, useShortcut } from '@/ui/common';
import styles from './ExportMenu.module.css';

type Status = { kind: 'ok' | 'error' | 'busy'; text: string } | null;

export function ExportMenu() {
  const engine = useEngine();
  const [open, setOpen] = useState(false);
  const [loops, setLoops] = useState<number>(WAV_LOOP_OPTIONS[0]);
  const [status, setStatus] = useState<Status>(null);
  const root = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const getSketch = () => useApp.getState().sketch;

  useShortcut('mod+e', () => setOpen((o) => !o), { inInput: true });

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = async (busy: string, done: string, job: () => Promise<unknown> | unknown) => {
    setStatus({ kind: 'busy', text: busy });
    try {
      const result = await job();
      if (result === false) throw new Error('The browser blocked clipboard access');
      setStatus({ kind: 'ok', text: done });
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <div className={styles.root} ref={root}>
      <Button
        aria-haspopup="menu"
        aria-expanded={open}
        title="Export (Ctrl/⌘ E)"
        data-testid="export-button"
        onClick={() => setOpen((o) => !o)}
      >
        ⤓ Export
      </Button>
      {open && (
        <div className={styles.menu} role="menu" data-testid="export-menu">
          <button
            ref={first}
            type="button"
            role="menuitem"
            className={styles.item}
            data-testid="export-midi"
            onClick={() => void run('Writing MIDI…', 'MIDI saved', () => downloadMidi(getSketch()))}
          >
            MIDI file <span className={styles.hint}>one track per track</span>
          </button>
          <div className={styles.row}>
            <button
              type="button"
              role="menuitem"
              className={styles.item}
              data-testid="export-wav"
              onClick={() =>
                void run('Rendering WAV…', 'WAV saved', () =>
                  downloadWav(engine, getSketch(), loops),
                )
              }
            >
              WAV file <span className={styles.hint}>16-bit, 44.1 kHz</span>
            </button>
            <div className={styles.loops}>
              {WAV_LOOP_OPTIONS.map((n) => (
                <Button
                  key={n}
                  variant="ghost"
                  pressed={loops === n}
                  data-testid={`export-loops-${n}`}
                  title={`${n} ${n === 1 ? 'loop' : 'loops'}`}
                  onClick={() => setLoops(n)}
                >
                  ×{n}
                </Button>
              ))}
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            data-testid="export-chords"
            onClick={() =>
              void run('Copying…', 'Chord text copied', () => copyChordText(getSketch()))
            }
          >
            Copy chord text
          </button>
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            data-testid="export-share"
            onClick={() =>
              void run('Making link…', 'Share link copied', async () =>
                copyText(await shareUrl(getSketch(), location.href)),
              )
            }
          >
            Copy share link <span className={styles.hint}>the whole sketch, in the URL</span>
          </button>
          <div
            className={styles.status}
            data-kind={status?.kind}
            data-testid="export-status"
            aria-live="polite"
          >
            {status?.text}
          </div>
        </div>
      )}
    </div>
  );
}
