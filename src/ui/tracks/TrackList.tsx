import { INSTRUMENT_IDS, type InstrumentId, ops, type Track } from '@/model';
import { useApp } from '@/store';
import {
  Button,
  CloseIcon,
  InlineText,
  PlusIcon,
  Select,
  Slider,
  Toggle,
  trackColor,
  useShortcut,
} from '@/ui/common';
import styles from './TrackList.module.css';

const INSTRUMENTS = INSTRUMENT_IDS.map((id) => ({ value: id, label: id }));
const SLOTS = [1, 2, 3, 4, 5, 6] as const;

function TrackRow({
  track,
  index,
  selected,
  onlyTrack,
}: {
  track: Track;
  index: number;
  selected: boolean;
  onlyTrack: boolean;
}) {
  const { selectTrack, updateTrack, removeTrack, beginGesture, endGesture } = useApp(
    (s) => s.actions,
  );
  const n = index + 1;
  const tone = trackColor(index);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a pointer shortcut; the number button is the keyboard route
    <div
      className={styles.row}
      style={{ '--tone': tone } as React.CSSProperties}
      aria-current={selected ? 'true' : undefined}
      data-testid={`track-${n}`}
      onClick={() => selectTrack(track.id)}
    >
      <div className={styles.head}>
        <button
          type="button"
          className={styles.num}
          aria-label={`Select track ${n}`}
          title={`Select track (${n})`}
          data-testid={`track-${n}-select`}
          onClick={() => selectTrack(track.id)}
        >
          {n}
        </button>
        <InlineText
          className={styles.name}
          label={`Track ${n} name`}
          editOn="dblclick"
          value={track.name}
          onCommit={(name) => updateTrack(track.id, { name })}
          testId={`track-${n}-name`}
        />
      </div>
      <Select
        compact
        label={`Track ${n} instrument`}
        value={track.instrument}
        options={INSTRUMENTS}
        onChange={(instrument: InstrumentId) => updateTrack(track.id, { instrument })}
        testId={`track-${n}-instrument`}
      />
      <div className={styles.volume}>
        <Slider
          label={`Track ${n} volume`}
          tone={tone}
          value={track.volume}
          onChange={(volume) => updateTrack(track.id, { volume })}
          onGestureStart={beginGesture}
          onGestureEnd={endGesture}
          testId={`track-${n}-volume`}
        />
        <div className={styles.side}>
          <Toggle
            label={`Mute track ${n}`}
            pressed={track.muted}
            tone="var(--danger)"
            testId={`track-${n}-mute`}
            onChange={(muted) => updateTrack(track.id, { muted })}
          >
            M
          </Toggle>
          <Toggle
            label={`Solo track ${n}`}
            pressed={track.solo}
            testId={`track-${n}-solo`}
            onChange={(solo) => updateTrack(track.id, { solo })}
          >
            S
          </Toggle>
          <Button
            variant="ghost"
            aria-label={`Remove track ${n}`}
            title={onlyTrack ? 'A sketch needs at least one track' : 'Remove track (undoable)'}
            disabled={onlyTrack}
            data-testid={`track-${n}-remove`}
            style={{ minWidth: 22, height: 22, padding: 0 }}
            onClick={() => removeTrack(track.id)}
          >
            <CloseIcon size={10} />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function TrackList() {
  const sketch = useApp((s) => s.sketch);
  const selectedId = useApp((s) => s.selectedTrackId);
  const { addTrack, selectTrack, updateTrack } = useApp((s) => s.actions);
  const { tracks } = sketch;

  // 1–6 select a track; M and S act on the selected one (docs/PRODUCT.md § Keyboard shortcuts).
  for (const slot of SLOTS) {
    // biome-ignore lint/correctness/useHookAtTopLevel: SLOTS is a constant, so the hook order never changes
    useShortcut(String(slot), () => {
      const t = tracks[slot - 1];
      if (t) selectTrack(t.id);
    });
  }
  const selected = tracks.find((t) => t.id === selectedId);
  useShortcut('m', () => selected && updateTrack(selected.id, { muted: !selected.muted }));
  useShortcut('s', () => selected && updateTrack(selected.id, { solo: !selected.solo }));

  const full = tracks.length >= SLOTS.length;
  const canChords = ops.canAddTrack(sketch, 'chords');
  return (
    <section className={styles.list} data-testid="track-list" aria-label="Tracks">
      {tracks.map((t, i) => (
        <TrackRow
          key={t.id}
          track={t}
          index={i}
          selected={t.id === selectedId}
          onlyTrack={tracks.length <= 1}
        />
      ))}
      <div className={styles.add}>
        <Button
          variant="ghost"
          disabled={full}
          data-testid="add-notes-track"
          title="Add a note track"
          onClick={() => addTrack('notes')}
        >
          <PlusIcon size={11} />
          Notes
        </Button>
        <Button
          variant="ghost"
          disabled={!canChords}
          data-testid="add-chord-track"
          title={canChords ? 'Add the chord track' : 'A sketch has one chord track'}
          onClick={() => addTrack('chords')}
        >
          <PlusIcon size={11} />
          Chords
        </Button>
        <span className={styles.hint}>
          {tracks.length}/{SLOTS.length}
        </span>
      </div>
    </section>
  );
}
