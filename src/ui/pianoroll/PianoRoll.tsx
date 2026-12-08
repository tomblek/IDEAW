// M0 PLACEHOLDER (stream C replaces it): lists the selected note track's notes as text.
import { useApp } from '@/store';
import { pitchName } from '@/theory';
import styles from './PianoRoll.module.css';

export function PianoRoll() {
  const track = useApp((s) => s.sketch.tracks.find((t) => t.id === s.selectedTrackId));
  return (
    <section className={styles.roll} data-testid="piano-roll" aria-label="Piano roll">
      {track?.kind === 'notes' ? (
        <>
          <h2 className={styles.title}>{track.name}</h2>
          {track.notes.length === 0 ? (
            <p className={styles.dim}>No notes yet.</p>
          ) : (
            <ul className={styles.notes}>
              {track.notes.map((n) => (
                <li key={n.id}>
                  {pitchName(n.pitch)} at tick {n.start}, length {n.duration}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className={styles.dim}>Select a note track (Melody or Bass) to edit its notes.</p>
      )}
    </section>
  );
}
