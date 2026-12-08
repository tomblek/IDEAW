// M0 PLACEHOLDER (stream A replaces it): a plain textarea bound to setChordText, plus parse errors.
import { useEffect, useRef } from 'react';
import { useApp } from '@/store';
import { parseProgression } from '@/theory';
import { registerFocusTarget } from '@/ui/common';
import styles from './ChordLane.module.css';

export function ChordLane() {
  const track = useApp((s) => s.sketch.tracks.find((t) => t.kind === 'chords'));
  const beatsPerBar = useApp((s) => s.sketch.beatsPerBar);
  const setChordText = useApp((s) => s.actions.setChordText);
  const input = useRef<HTMLTextAreaElement>(null);

  // The shell's `C` shortcut focuses this by name (ui features can't import each other).
  useEffect(() => registerFocusTarget('chords', () => input.current?.focus()), []);

  if (track?.kind !== 'chords') {
    return (
      <section className={styles.lane} data-testid="chord-lane">
        No chord track
      </section>
    );
  }
  const { errors } = parseProgression(track.text, { beatsPerBar });
  return (
    <section className={styles.lane} data-testid="chord-lane" aria-label="Chords">
      <textarea
        ref={input}
        className={styles.input}
        data-testid="chord-input"
        aria-label="Chord text"
        rows={1}
        spellCheck={false}
        value={track.text}
        onChange={(e) => setChordText(track.id, e.target.value)}
      />
      <ul className={styles.errors} data-testid="chord-errors">
        {errors.map((e) => (
          <li key={`${e.src[0]}:${e.message}`}>{e.message}</li>
        ))}
      </ul>
    </section>
  );
}
