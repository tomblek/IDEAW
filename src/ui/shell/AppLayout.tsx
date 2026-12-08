import type { ReactNode } from 'react';
import styles from './AppLayout.module.css';

interface Props {
  transport: ReactNode;
  tracks: ReactNode;
  sketchbook: ReactNode;
  chordLane: ReactNode;
  pianoRoll: ReactNode;
}

/** The screen from docs/PRODUCT.md: the chord lane is always visible, the piano roll fills the rest. */
export function AppLayout({ transport, tracks, sketchbook, chordLane, pianoRoll }: Props) {
  return (
    <div className={styles.layout} data-testid="app-layout">
      <div className={styles.transport}>{transport}</div>
      <aside className={styles.side}>
        {tracks}
        {sketchbook}
      </aside>
      <main className={styles.main}>
        {chordLane}
        {pianoRoll}
      </main>
    </div>
  );
}
