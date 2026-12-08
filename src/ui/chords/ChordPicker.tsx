import { useState } from 'react';
import type { Key } from '@/model';
import { pitchClassName } from '@/theory';
import { Button } from '@/ui/common';
import styles from './ChordLane.module.css';
import { inKeyChords } from './inKey';

const ROOTS = Array.from({ length: 12 }, (_, pc) => pitchClassName(pc));
/** [label, typed quality]. A short row on purpose: anything rarer is typed. */
const QUALITIES: ReadonlyArray<readonly [string, string]> = [
  ['maj', ''],
  ['m', 'm'],
  ['7', '7'],
  ['maj7', 'maj7'],
  ['m7', 'm7'],
  ['dim', 'dim'],
  ['sus4', 'sus4'],
  ['add9', 'add9'],
];

interface Props {
  keySig: Key;
  /** True when a chord block is selected, so a click replaces it instead of appending. */
  replacing: boolean;
  onPick(symbol: string): void;
}

/** Click a chord in: the text stays the only stored form (D-022). Letters only, the key never changes them (D-019). */
export function ChordPicker({ keySig, replacing, onPick }: Props) {
  const [quality, setQuality] = useState('');
  const [bass, setBass] = useState('');
  const verb = replacing ? 'Replace with' : 'Add';
  const symbolFor = (root: string) => root + quality + (bass ? `/${bass}` : '');

  return (
    <div className={styles.picker} data-testid="chord-picker">
      <fieldset className={styles.row} aria-label="Root">
        {ROOTS.map((root) => (
          <Button
            key={root}
            data-testid={`pick-root-${root}`}
            title={`${verb} ${symbolFor(root)}`}
            onClick={() => onPick(symbolFor(root))}
          >
            {root}
          </Button>
        ))}
      </fieldset>
      <fieldset className={styles.row} aria-label="Quality">
        {QUALITIES.map(([label, q]) => (
          <Button
            key={label}
            data-testid={`pick-quality-${label}`}
            pressed={quality === q}
            onClick={() => setQuality(q)}
          >
            {label}
          </Button>
        ))}
        <label className={styles.bass}>
          bass
          <select
            data-testid="pick-bass"
            value={bass}
            onChange={(e) => setBass(e.target.value)}
            aria-label="Bass note"
          >
            <option value="">–</option>
            {ROOTS.map((r) => (
              <option key={r} value={r}>
                /{r}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <fieldset className={styles.row} aria-label="In key">
        <span className={styles.hint}>in key</span>
        {inKeyChords(keySig).map((symbol) => (
          <Button
            key={symbol}
            data-testid={`pick-inkey-${symbol}`}
            title={`${verb} ${symbol}`}
            onClick={() => onPick(symbol)}
          >
            {symbol}
          </Button>
        ))}
      </fieldset>
    </div>
  );
}
