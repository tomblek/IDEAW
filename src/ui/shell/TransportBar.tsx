import { type ReactNode, useEffect, useRef, useState } from 'react';
import { LIMITS } from '@/model';
import { useApp } from '@/store';
import { pitchClassName } from '@/theory';
import {
  Button,
  InlineText,
  MetronomeIcon,
  NumberDrag,
  PlayIcon,
  RedoIcon,
  Select,
  StopIcon,
  UndoIcon,
  useEngine,
  useEngineState,
  useShortcut,
} from '@/ui/common';
import { ExportMenu } from './ExportMenu';
import { IdeaButton } from './IdeaButton';
import { togglePlayback } from './playback';
import styles from './TransportBar.module.css';
import { pushTap, tapTempo } from './tapTempo';

const TONICS = Array.from({ length: 12 }, (_, pc) => ({ value: pc, label: pitchClassName(pc) }));
const MODES = [
  { value: 'major', label: 'major' },
  { value: 'minor', label: 'minor' },
] as const;
const METERS = [
  { value: 4, label: '4/4' },
  { value: 3, label: '3/4' },
] as const;
const LENGTHS = [1, 2, 4, 8, 16, 32].map((n) => ({
  value: n,
  label: `${n} ${n === 1 ? 'bar' : 'bars'}`,
}));

/** `children` sits after the metronome: the app puts the record controls there (stream G). */
export function TransportBar({ children }: { children?: ReactNode }) {
  const engine = useEngine();
  const state = useEngineState();
  const sketch = useApp((s) => s.sketch);
  const canUndo = useApp((s) => s.canUndo);
  const canRedo = useApp((s) => s.canRedo);
  const { setSketchProps, beginGesture, endGesture, undo, redo } = useApp((s) => s.actions);
  const [metronome, setMetronome] = useState(false);
  const taps = useRef<number[]>([]);

  useEffect(() => engine.setMetronome(metronome), [engine, metronome]);
  useShortcut('space', () => void togglePlayback(engine));
  useShortcut('k', () => setMetronome((on) => !on));
  const tap = () => {
    taps.current = pushTap(taps.current, performance.now());
    const bpm = tapTempo(taps.current);
    if (bpm !== null) setSketchProps({ bpm });
  };
  useShortcut('t', tap);

  const playing = state === 'playing';
  return (
    <header className={styles.bar} data-testid="transport">
      <strong className={styles.brand}>IDEAW</strong>
      <InlineText
        className={styles.name}
        label="Sketch name"
        value={sketch.name}
        onCommit={(name) => setSketchProps({ name })}
        testId="sketch-name"
      />
      <span className={styles.divider} />
      <Button
        variant="primary"
        className={styles.play}
        data-testid="play-button"
        data-state={state}
        aria-label={playing ? 'Stop' : 'Play'}
        title={`${playing ? 'Stop' : 'Play'} (Space)`}
        onClick={() => void togglePlayback(engine)}
      >
        {playing ? <StopIcon /> : <PlayIcon />}
        {playing ? 'Stop' : 'Play'}
      </Button>
      <NumberDrag
        label="BPM"
        value={sketch.bpm}
        min={LIMITS.minBpm}
        max={LIMITS.maxBpm}
        onChange={(bpm) => setSketchProps({ bpm })}
        onGestureStart={beginGesture}
        onGestureEnd={endGesture}
        testId="bpm"
      />
      <Button
        variant="ghost"
        aria-label="Tap tempo"
        title="Tap tempo (T), tap in time"
        data-testid="tap-tempo"
        onClick={tap}
      >
        Tap
      </Button>
      <div className={styles.selectCell}>
        <span className={styles.caption}>Meter</span>
        <Select
          label="Meter"
          value={sketch.beatsPerBar}
          options={METERS}
          onChange={(beatsPerBar) => setSketchProps({ beatsPerBar })}
          testId="meter"
        />
      </div>
      <div className={styles.selectCell}>
        <span className={styles.caption}>Loop</span>
        <Select
          label="Loop length"
          value={sketch.lengthBars}
          options={LENGTHS}
          onChange={(lengthBars) => setSketchProps({ lengthBars })}
          testId="length"
        />
      </div>
      <div className={styles.selectCell}>
        <span className={styles.caption}>Key</span>
        <div className={styles.group}>
          <Select
            label="Key tonic"
            value={sketch.key.tonic}
            options={TONICS}
            onChange={(tonic) => setSketchProps({ key: { ...sketch.key, tonic } })}
            testId="key-tonic"
          />
          <Select
            label="Key mode"
            value={sketch.key.mode}
            options={MODES}
            onChange={(mode) => setSketchProps({ key: { ...sketch.key, mode } })}
            testId="key-mode"
          />
        </div>
      </div>
      <Button
        variant="default"
        pressed={metronome}
        aria-label="Metronome"
        title="Metronome (K)"
        data-testid="metronome"
        onClick={() => setMetronome((on) => !on)}
      >
        <MetronomeIcon />
        Click
      </Button>
      <IdeaButton />
      {children}
      <span className={styles.spacer} />
      <ExportMenu />
      <div className={styles.group}>
        <Button
          variant="ghost"
          aria-label="Undo"
          title="Undo (Ctrl/⌘ Z)"
          data-testid="undo"
          disabled={!canUndo}
          onClick={undo}
        >
          <UndoIcon />
        </Button>
        <Button
          variant="ghost"
          aria-label="Redo"
          title="Redo (Ctrl/⌘ ⇧ Z)"
          data-testid="redo"
          disabled={!canRedo}
          onClick={redo}
        >
          <RedoIcon />
        </Button>
      </div>
    </header>
  );
}
