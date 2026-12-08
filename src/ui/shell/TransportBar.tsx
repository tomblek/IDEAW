// M0 PLACEHOLDER (stream D replaces it): working Play/Stop and Space, read-only readouts.
import { useEffect } from 'react';
import { useApp } from '@/store';
import { pitchClassName } from '@/theory';
import { Button, useEngine, useEngineState } from '@/ui/common';
import { togglePlayback } from './playback';
import styles from './TransportBar.module.css';

const isTextInput = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export function TransportBar() {
  const engine = useEngine();
  const state = useEngineState();
  const sketch = useApp((s) => s.sketch);

  // Stream D replaces this with the shortcut registry (docs/PRODUCT.md § Keyboard shortcuts).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTextInput(e.target)) return;
      e.preventDefault();
      void togglePlayback(engine);
    };
    // A focused button also clicks on Space keyup; swallow it so Space never toggles twice.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTextInput(e.target)) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine]);

  const playing = state === 'playing';
  return (
    <header className={styles.bar} data-testid="transport">
      <strong className={styles.brand}>IDEAW</strong>
      <span data-testid="sketch-name">{sketch.name}</span>
      <Button
        variant="primary"
        data-testid="play-button"
        data-state={state}
        aria-label={playing ? 'Stop' : 'Play'}
        onClick={() => void togglePlayback(engine)}
      >
        {playing ? '■ Stop' : '▶ Play'}
      </Button>
      <span>{sketch.bpm} BPM</span>
      <span>{sketch.beatsPerBar}/4</span>
      <span>
        {pitchClassName(sketch.key.tonic)} {sketch.key.mode}
      </span>
      <span>{sketch.lengthBars} bars</span>
    </header>
  );
}
