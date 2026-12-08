import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultSketch, newId, type Sketch } from '@/model';
import { useApp } from '@/store';
import { pitchClassName } from '@/theory';
import { Button, useShortcut } from '@/ui/common';
import { distinctName, timeAgo, variationName } from './format';
import { QuickSwitcher } from './QuickSwitcher';
import styles from './SketchbookPanel.module.css';
import { type SketchMetaView, useSketchbookService } from './service';

const TOAST_MS = 7000;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SketchbookPanel() {
  const service = useSketchbookService();
  const current = useApp((s) => s.sketch);
  const loadSketch = useApp((s) => s.actions.loadSketch);
  const [metas, setMetas] = useState<SketchMetaView[]>([]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [switcher, setSwitcher] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);

  const say = useCallback((text: string, undo?: () => void) => {
    clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const refresh = useCallback(async () => {
    if (!service) return;
    await service.flush();
    setMetas(await service.list());
    setNow(Date.now());
  }, [service]);

  // List on mount and shortly after every edit (autosave writes after 500 ms), plus a tick so "3 min ago" stays true.
  const stamp = current.updatedAt;
  const id = current.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh again whenever the sketch is edited or switched
  useEffect(() => {
    const t = setTimeout(() => void refresh(), 700);
    return () => clearTimeout(t);
  }, [refresh, stamp, id]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  /** Make `sketch` the open one and keep it stored. */
  const openSketch = useCallback(
    async (sketch: Sketch) => {
      if (!service) return;
      await service.flush();
      loadSketch(sketch);
      await service.save(sketch);
      await service.setLastOpened(sketch.id);
      await refresh();
    },
    [service, loadSketch, refresh],
  );

  const open = async (metaId: string) => {
    if (!service || metaId === current.id) return;
    await service.flush();
    const sketch = await service.load(metaId);
    if (sketch) await openSketch(sketch);
    else say('That sketch could not be read.');
  };

  const newSketch = useCallback(async () => {
    const fresh = createDefaultSketch();
    // Two sketches made in the same minute would share a name: ask the store of names, not the (possibly stale) list.
    const taken = service ? (await service.list()).map((m) => m.name) : [];
    await openSketch({ ...fresh, name: distinctName(fresh.name, taken) });
  }, [openSketch, service]);
  useShortcut('alt+n', () => void newSketch());

  const closeSwitcher = useCallback(() => {
    setSwitcher(false);
    returnFocus.current?.focus();
    returnFocus.current = null;
  }, []);
  useShortcut(
    'mod+k',
    () => {
      if (switcher) return closeSwitcher();
      returnFocus.current = document.activeElement as HTMLElement | null;
      setSwitcher(true);
    },
    { inInput: true },
  );
  const listForSwitcher = useCallback(async () => {
    await service?.flush();
    return (await service?.list()) ?? [];
  }, [service]);

  const duplicate = async (metaId: string) => {
    if (!service) return;
    await service.flush();
    const source = metaId === current.id ? current : await service.load(metaId);
    if (!source) return;
    const t = Date.now();
    const copy: Sketch = {
      ...source,
      id: newId(),
      name: variationName(
        source.name,
        metas.map((m) => m.name),
      ),
      createdAt: t,
      updatedAt: t,
    };
    await openSketch(copy);
    say(`Made “${copy.name}”`);
  };

  const commitRename = async (metaId: string) => {
    const name = draft.trim();
    setRenaming(null);
    if (!service || !name) return;
    if (metaId === current.id) {
      useApp.getState().actions.setSketchProps({ name });
      return;
    }
    const sketch = await service.load(metaId);
    if (sketch) await service.save({ ...sketch, name });
    await refresh();
  };

  const remove = async (metaId: string) => {
    if (!service) return;
    await service.flush();
    const sketch = metaId === current.id ? current : await service.load(metaId);
    if (!sketch) return;
    const wasOpen = metaId === current.id;
    if (wasOpen) {
      const other = metas.find((m) => m.id !== metaId);
      const next = other ? await service.load(other.id) : null;
      loadSketch(next ?? createDefaultSketch());
    }
    await service.remove(metaId);
    await service.flush();
    await refresh();
    say(`Deleted “${sketch.name}”`, async () => {
      await service.save(sketch);
      setToast(null);
      if (wasOpen) await openSketch(sketch);
      else await refresh();
    });
  };

  const exportOne = async (metaId: string) => {
    if (!service) return;
    await service.flush();
    const sketch = metaId === current.id ? current : await service.load(metaId);
    if (sketch)
      download(`${service.fileName(sketch.name)}.ideaw.json`, service.serialize([sketch]));
  };

  const exportAll = async () => {
    if (!service) return;
    await service.flush();
    const all = (await Promise.all(metas.map((m) => service.load(m.id)))).filter(
      (s): s is Sketch => s !== null,
    );
    download('ideaw-sketchbook.json', service.serialize(all));
  };

  const importFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!service || files.length === 0) return;
    try {
      const taken = new Set(metas.map((m) => m.id));
      const sketches: Sketch[] = [];
      for (const f of files) {
        for (const s of service.parse(await f.text())) {
          // Never overwrite a sketch you already have: an imported copy of a known id becomes a new sketch.
          sketches.push(taken.has(s.id) ? { ...s, id: newId() } : s);
        }
      }
      for (const s of sketches) await service.save(s);
      const first = sketches[0];
      if (first) await openSketch(first);
      say(`Imported ${sketches.length} sketch${sketches.length === 1 ? '' : 'es'}`);
    } catch (err) {
      say(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  if (!service) {
    return (
      <section className={styles.panel} data-testid="sketchbook" aria-label="Sketchbook">
        <h2 className={styles.title}>Sketchbook</h2>
        <p className={styles.dim}>Current: {current.name}</p>
      </section>
    );
  }

  return (
    <section className={styles.panel} data-testid="sketchbook" aria-label="Sketchbook">
      <header className={styles.head}>
        <h2 className={styles.title}>Sketchbook</h2>
        <Button
          onClick={() => void newSketch()}
          title="New sketch (Alt N)"
          data-testid="sketch-new"
        >
          + New
        </Button>
        <Button
          variant="ghost"
          onClick={() => fileInput.current?.click()}
          title="Import sketches from a JSON file"
          data-testid="sketch-import-button"
        >
          Import
        </Button>
        <Button
          variant="ghost"
          onClick={() => void exportAll()}
          title="Export every sketch as one JSON file"
          data-testid="sketch-export-all"
        >
          Export all
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          multiple
          hidden
          data-testid="sketch-import-input"
          onChange={(e) => void importFiles(e)}
        />
      </header>
      <ul className={styles.list} data-testid="sketch-list">
        {metas.map((m) => {
          const isCurrent = m.id === current.id;
          return (
            <li
              key={m.id}
              className={`${styles.row} ${isCurrent ? styles.current : ''}`}
              data-testid="sketch-row"
              data-current={isCurrent}
            >
              {renaming === m.id ? (
                <input
                  className={styles.rename}
                  aria-label="Sketch name"
                  value={draft}
                  // biome-ignore lint/a11y/noAutofocus: the field appears because the user asked to rename
                  autoFocus
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={() => void commitRename(m.id)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') void commitRename(m.id);
                    else if (e.key === 'Escape') setRenaming(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={styles.open}
                  onClick={() => void open(m.id)}
                  aria-current={isCurrent}
                >
                  <span className={styles.name}>{m.name}</span>
                  <span className={styles.meta}>
                    {pitchClassName(m.key.tonic)} {m.key.mode} · {m.bpm} BPM ·{' '}
                    {timeAgo(m.updatedAt, now)}
                  </span>
                </button>
              )}
              <span className={styles.actions}>
                <button
                  type="button"
                  title="Rename"
                  aria-label="Rename"
                  onClick={() => {
                    setDraft(m.name);
                    setRenaming(m.id);
                  }}
                >
                  ✎
                </button>
                <button
                  type="button"
                  title="Save a copy as a variation"
                  aria-label="Variation"
                  onClick={() => void duplicate(m.id)}
                >
                  ⧉
                </button>
                <button
                  type="button"
                  title="Export as JSON"
                  aria-label="Export"
                  onClick={() => void exportOne(m.id)}
                >
                  ⤓
                </button>
                <button
                  type="button"
                  title="Delete"
                  aria-label="Delete"
                  onClick={() => void remove(m.id)}
                >
                  ✕
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {switcher && (
        <QuickSwitcher
          load={listForSwitcher}
          currentId={current.id}
          onClose={closeSwitcher}
          onPick={(id) => {
            closeSwitcher();
            void open(id);
          }}
        />
      )}
      {toast && (
        <div className={styles.toast} role="status" data-testid="sketch-toast">
          <span>{toast.text}</span>
          {toast.undo && (
            <Button
              variant="ghost"
              onClick={() => void toast.undo?.()}
              data-testid="sketch-undo-delete"
            >
              Undo
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
