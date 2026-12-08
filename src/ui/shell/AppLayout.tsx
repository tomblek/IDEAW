import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { installShortcutListener } from '@/ui/common';
import styles from './AppLayout.module.css';
import { ShellShortcuts } from './ShellShortcuts';

interface Props {
  transport: ReactNode;
  tracks: ReactNode;
  sketchbook: ReactNode;
  chordLane: ReactNode;
  pianoRoll: ReactNode;
}

/** The screen from docs/PRODUCT.md: the chord lane is always visible, the piano roll fills the rest. */
export function AppLayout({ transport, tracks, sketchbook, chordLane, pianoRoll }: Props) {
  // The one keydown listener for the whole app; every feature registers its shortcuts into it.
  useEffect(() => installShortcutListener(), []);
  return (
    <div className={styles.layout} data-testid="app-layout">
      <ShellShortcuts />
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
