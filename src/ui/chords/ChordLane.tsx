import { useEffect, useMemo, useRef, useState } from 'react';
import { loopTicks, PPQ } from '@/model';
import { useApp } from '@/store';
import { type ChordEvent, parseProgression, voiceProgression } from '@/theory';
import { Button, registerFocusTarget, useEngine } from '@/ui/common';
import { ChordBlocks } from './ChordBlocks';
import styles from './ChordLane.module.css';
import { ChordPicker } from './ChordPicker';
import { ChordText } from './ChordText';
import { appendChord, removeChord, replaceChord } from './chordText';

const MIN_OCTAVE = 2;
const MAX_OCTAVE = 6;
const PREVIEW_TICKS = 2 * PPQ;
const PICKER_KEY = 'ideaw.chordPicker';

function readPickerOpen(): boolean {
  try {
    return localStorage.getItem(PICKER_KEY) !== 'closed';
  } catch {
    return true;
  }
}

export function ChordLane() {
  const track = useApp((s) => s.sketch.tracks.find((t) => t.kind === 'chords'));
  const sketch = useApp((s) => s.sketch);
  const view = useApp((s) => s.view);
  const { setChordText, updateTrack, bakeChordTrack, setSketchProps } = useApp((s) => s.actions);
  const engine = useEngine();
  const input = useRef<HTMLTextAreaElement>(null);
  const [selected, setSelected] = useState<readonly [number, number] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(readPickerOpen);

  // The shell's `C` shortcut focuses this by name (ui features can't import each other).
  useEffect(() => registerFocusTarget('chords', () => input.current?.focus()), []);

  const text = track?.kind === 'chords' ? track.text : '';
  const beatsPerBar = sketch.beatsPerBar;
  const progression = useMemo(() => parseProgression(text, { beatsPerBar }), [text, beatsPerBar]);

  if (track?.kind !== 'chords') {
    return (
      <section className={styles.lane} data-testid="chord-lane">
        No chord track
      </section>
    );
  }

  const trackId = track.id;
  const barTicks = PPQ * beatsPerBar;
  // A selection only means something while it still points at a chord token (typing can move it).
  const selectedEvent = selected
    ? progression.events.find((e) => e.src[0] === selected[0] && e.src[1] === selected[1])
    : undefined;
  const toolong = progression.bars > sketch.lengthBars && progression.bars <= 32;

  function audition(symbol: string) {
    const { events } = parseProgression(symbol, { beatsPerBar });
    const notes = voiceProgression(
      events,
      track?.kind === 'chords' ? track.voicing : DEFAULT_VOICING,
    );
    // A click is a user gesture, so it may unlock audio (docs/PLAN.md § Risks).
    void engine.unlock().then(() => {
      for (const n of notes) engine.previewNote(trackId, n.pitch, PREVIEW_TICKS);
    });
  }

  function pick(symbol: string) {
    audition(symbol);
    if (selectedEvent) {
      setChordText(trackId, replaceChord(text, selectedEvent.src, symbol));
      setSelected([selectedEvent.src[0], selectedEvent.src[0] + symbol.length]);
    } else {
      setChordText(trackId, appendChord(text, symbol));
    }
  }

  function removeSelected() {
    if (!selectedEvent) return;
    setChordText(trackId, removeChord(text, selectedEvent.src));
    setSelected(null);
  }

  function togglePicker() {
    const next = !pickerOpen;
    setPickerOpen(next);
    try {
      localStorage.setItem(PICKER_KEY, next ? 'open' : 'closed');
    } catch {
      /* private mode: the toggle still works for this visit */
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const typing =
      e.target instanceof HTMLElement && /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName);
    if (typing || !selectedEvent) return;
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      removeSelected();
    } else if (e.key === 'Escape') {
      setSelected(null);
    }
  }

  const select = (event: ChordEvent) =>
    setSelected(selectedEvent === event ? null : [event.src[0], event.src[1]]);
  const { voicing } = track;
  const setVoicing = (patch: Partial<typeof voicing>) =>
    updateTrack(trackId, { voicing: { ...voicing, ...patch } });

  return (
    <section
      className={styles.lane}
      data-testid="chord-lane"
      aria-label="Chords"
      onKeyDown={onKeyDown}
    >
      <ChordText
        text={track.text}
        errors={progression.errors}
        selected={selectedEvent ? selectedEvent.src : null}
        onChange={(t) => setChordText(trackId, t)}
        inputRef={input}
      />
      <ul className={styles.errors} data-testid="chord-errors">
        {progression.errors.map((e) => (
          <li key={`${e.src[0]}:${e.message}`}>{e.message}</li>
        ))}
      </ul>

      <div className={styles.toolbar}>
        <Button
          data-testid="octave-down"
          title="Voicing octave down"
          disabled={voicing.octave <= MIN_OCTAVE}
          onClick={() => setVoicing({ octave: voicing.octave - 1 })}
        >
          −
        </Button>
        <span className={styles.octave} data-testid="octave-value">
          Oct {voicing.octave}
        </span>
        <Button
          data-testid="octave-up"
          title="Voicing octave up"
          disabled={voicing.octave >= MAX_OCTAVE}
          onClick={() => setVoicing({ octave: voicing.octave + 1 })}
        >
          +
        </Button>
        <Button
          data-testid="bass-toggle"
          pressed={voicing.bass}
          title="Add a bass note under each chord"
          onClick={() => setVoicing({ bass: !voicing.bass })}
        >
          Bass
        </Button>
        <Button
          data-testid="picker-toggle"
          pressed={pickerOpen}
          title="Show or hide the chord picker"
          onClick={togglePicker}
        >
          Pick
        </Button>
        <Button
          data-testid="chord-bake"
          title="Copy these chords into an editable note track"
          onClick={() => bakeChordTrack(trackId)}
        >
          Bake
        </Button>
        {toolong && (
          <span className={styles.hint} data-testid="chord-extend-hint">
            Loop is {sketch.lengthBars} bars, progression is {progression.bars}:{' '}
            <button
              type="button"
              className={styles.link}
              data-testid="chord-extend"
              onClick={() => setSketchProps({ lengthBars: progression.bars })}
            >
              extend?
            </button>
          </span>
        )}
      </div>

      <div className={styles.blocksWrap}>
        <ChordBlocks
          events={progression.events}
          spanTicks={progression.bars * barTicks}
          loopTicks={loopTicks(sketch)}
          beatsPerBar={beatsPerBar}
          pxPerBeat={view.pxPerBeat}
          scrollTick={view.scrollTick}
          selectedSrc={selectedEvent ? selectedEvent.src : null}
          onSelect={select}
        />
      </div>

      {pickerOpen && (
        <ChordPicker keySig={sketch.key} replacing={selectedEvent !== undefined} onPick={pick} />
      )}
    </section>
  );
}

const DEFAULT_VOICING = { octave: 4, bass: true, pattern: 'block' } as const;
