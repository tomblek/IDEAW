// M0 PLACEHOLDER (stream D replaces it): lists the tracks and selects on click.
import { useApp } from '@/store';
import styles from './TrackList.module.css';

export function TrackList() {
  const tracks = useApp((s) => s.sketch.tracks);
  const selectedId = useApp((s) => s.selectedTrackId);
  const selectTrack = useApp((s) => s.actions.selectTrack);
  return (
    <section className={styles.list} data-testid="track-list" aria-label="Tracks">
      {tracks.map((t, i) => (
        <button
          key={t.id}
          type="button"
          className={styles.row}
          data-testid={`track-${i + 1}`}
          aria-current={t.id === selectedId ? 'true' : undefined}
          onClick={() => selectTrack(t.id)}
        >
          <span>
            {i + 1} {t.name}
          </span>
          <span className={styles.instrument}>{t.instrument}</span>
        </button>
      ))}
    </section>
  );
}
