import { useEffect, useMemo, useRef, useState } from 'react';
import { loopTicks, PPQ } from '@/model';
import { useApp } from '@/store';
import {
  BASS_STYLES,
  type BassStyle,
  type ChordEvent,
  generateBass,
  generateIdea,
  generateMotif,
  loopNotes,
  parseProgression,
  placeholders,
  suggestNext,
  voiceProgression,
} from '@/theory';
import { Button, registerFocusTarget, Select, useEngine, useShortcut } from '@/ui/common';
import { bassTarget } from './bassFill';
import { ChordBlocks } from './ChordBlocks';
import styles from './ChordLane.module.css';
import { ChordPicker } from './ChordPicker';
import { ChordText } from './ChordText';
import { appendChord, removeChord, replaceChord } from './chordText';
import { ideaTarget } from './ideaTarget';

const MIN_OCTAVE = 2;
const MAX_OCTAVE = 6;
const PREVIEW_TICKS = 2 * PPQ;
const PATTERNS = [
  { value: 'block', label: 'Block' },
  { value: 'arp-up', label: 'Arp up' },
  { value: 'pulse-8', label: 'Pulse 8ths' },
] as const;
const BASS_LABELS: Record<BassStyle, string> = {
  'root-whole': 'Root, whole',
  'root-8ths': 'Root, 8ths',
  'root-fifth': 'Root + 5th',
};
const BASS_OPTIONS: Array<{ value: BassStyle; label: string }> = BASS_STYLES.map((value) => ({
  value,
  label: BASS_LABELS[value],
}));
const PICKER_KEY = 'ideaw.chordPicker';

function readPickerOpen(): boolean {
  try {
    // Closed by default (D-048); a saved choice still wins.
    return localStorage.getItem(PICKER_KEY) === 'open';
  } catch {
    return false;
  }
}

export function ChordLane() {
  const track = useApp((s) => s.sketch.tracks.find((t) => t.kind === 'chords'));
  const sketch = useApp((s) => s.sketch);
  const view = useApp((s) => s.view);
  const selectedTrackId = useApp((s) => s.selectedTrackId);
  const {
    setChordText,
    updateTrack,
    bakeChordTrack,
    setSketchProps,
    addNotes,
    deleteNotes,
    beginGesture,
    endGesture,
    selectTrack,
    undo,
    redo,
  } = useApp((s) => s.actions);
  const engine = useEngine();
  const input = useRef<HTMLTextAreaElement>(null);
  const [selected, setSelected] = useState<readonly [number, number] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(readPickerOpen);
  const [caret, setCaret] = useState(0);
  const [bassStyle, setBassStyle] = useState<BassStyle>('root-whole');

  // The shell's `C` shortcut focuses this by name (ui features can't import each other).
  useEffect(() => registerFocusTarget('chords', () => input.current?.focus()), []);

  const text = track?.kind === 'chords' ? track.text : '';
  const beatsPerBar = sketch.beatsPerBar;
  const progression = useMemo(() => parseProgression(text, { beatsPerBar }), [text, beatsPerBar]);

  function togglePicker() {
    const next = !pickerOpen;
    setPickerOpen(next);
    try {
      localStorage.setItem(PICKER_KEY, next ? 'open' : 'closed');
    } catch {
      /* private mode: the toggle still works for this visit */
    }
  }

  /**
   * Roll an idea: new chords and a new melody in the target note track, one undo step (spec §8).
   * With `motifOnly` the chords stay and only the melody is rerolled over them.
   */
  function rollIdea(motifOnly: boolean) {
    if (track?.kind !== 'chords') return;
    const target = ideaTarget(sketch.tracks, selectedTrackId);
    if (!target) return;
    const seed = Math.floor(Math.random() * 4294967296);
    const { key, lengthBars } = sketch;
    const input = { key, lengthBars, beatsPerBar: sketch.beatsPerBar, seed };
    const idea = motifOnly
      ? { chordText: track.text, notes: generateMotif({ ...input, chordText: track.text }) }
      : generateIdea(input);
    beginGesture();
    if (!motifOnly) setChordText(track.id, idea.chordText);
    deleteNotes(
      target.id,
      target.notes.map((n) => n.id),
    );
    addNotes(target.id, idea.notes);
    endGesture();
    selectTrack(target.id);
  }

  useShortcut('shift+c', togglePicker);
  useShortcut('shift+i', () => rollIdea(false));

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

  // `?` slots (stream H): the one under the caret, else the first, offers three next chords in the key.
  const holes = placeholders(text);
  const hole = holes.find((h) => h[0] <= caret && caret <= h[1]) ?? holes[0];
  const prevChord = hole
    ? ([...progression.events].reverse().find((e) => e.src[1] <= hole[0]) ?? null)
    : null;
  const suggestions = hole ? suggestNext(prevChord, sketch.key) : [];
  const fillTarget = bassTarget(sketch.tracks, selectedTrackId);
  const rollTarget = ideaTarget(sketch.tracks, selectedTrackId);

  function pickSuggestion(symbol: string) {
    if (!hole) return;
    audition(symbol);
    setChordText(trackId, replaceChord(text, hole, symbol));
    input.current?.focus();
  }

  /** Replace the target's notes with a bass line from the chords: one undo step. */
  function fillBass() {
    if (!fillTarget) return;
    const once = generateBass(progression, bassStyle);
    const notes = loopNotes(once, progression.bars * barTicks, loopTicks(sketch));
    beginGesture();
    deleteNotes(
      fillTarget.id,
      fillTarget.notes.map((n) => n.id),
    );
    addNotes(fillTarget.id, notes);
    endGesture();
  }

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
        onCaret={setCaret}
        onUndo={undo}
        onRedo={redo}
        inputRef={input}
      />
      <ul className={styles.errors} data-testid="chord-errors">
        {progression.errors.map((e) => (
          <li key={`${e.src[0]}:${e.message}`}>{e.message}</li>
        ))}
      </ul>

      {hole && (
        <div className={styles.suggest} data-testid="chord-suggest">
          <span className={styles.hint}>Next chord?</span>
          {suggestions.map((symbol, i) => (
            <Button
              key={symbol}
              data-testid={`suggest-${i}`}
              title={`Replace ? with ${symbol}`}
              onClick={() => pickSuggestion(symbol)}
            >
              {symbol}
            </Button>
          ))}
        </div>
      )}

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
        <Select
          compact
          label="Chord rhythm pattern"
          testId="pattern-select"
          value={voicing.pattern}
          options={PATTERNS}
          onChange={(pattern) => setVoicing({ pattern })}
        />
        <Button
          data-testid="picker-toggle"
          pressed={pickerOpen}
          title="Show or hide the chord picker (Shift C)"
          onClick={togglePicker}
        >
          Pick
        </Button>
        <Select
          compact
          label="Bass style"
          testId="bass-style"
          value={bassStyle}
          options={BASS_OPTIONS}
          onChange={(v: BassStyle) => setBassStyle(v)}
        />
        <Button
          data-testid="bass-fill"
          disabled={!fillTarget}
          title={
            fillTarget
              ? `Replace the notes of "${fillTarget.name}" with a bass line from these chords (undoable)`
              : 'Add a note track first'
          }
          onClick={fillBass}
        >
          Fill bass
        </Button>
        <Button
          data-testid="idea-roll"
          disabled={!rollTarget}
          title={
            rollTarget
              ? `Roll new chords and a melody into "${rollTarget.name}" (Shift I; Shift+click keeps the chords). One undo step.`
              : 'Add a note track first'
          }
          onClick={(e) => rollIdea(e.shiftKey)}
        >
          <span aria-hidden="true">🎲</span> Idea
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
