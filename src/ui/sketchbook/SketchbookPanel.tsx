// M0 PLACEHOLDER (stream E replaces it).
import { useApp } from '@/store';
import styles from './SketchbookPanel.module.css';

export function SketchbookPanel() {
  const name = useApp((s) => s.sketch.name);
  return (
    <section className={styles.panel} data-testid="sketchbook" aria-label="Sketchbook">
      <h2 className={styles.title}>Sketchbook</h2>
      <p className={styles.dim}>Current: {name}</p>
      <p className={styles.dim}>
        Autosave and the sketch list arrive with stream E. For now the sketch is kept in this
        browser.
      </p>
    </section>
  );
}
