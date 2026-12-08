import { PPQ } from '@/model';
import type { ChordEvent } from '@/theory';
import styles from './ChordLane.module.css';

interface Props {
  events: ChordEvent[];
  /** Progression length in ticks; the blocks repeat after it until the loop ends. */
  spanTicks: number;
  loopTicks: number;
  beatsPerBar: number;
  pxPerBeat: number;
  scrollTick: number;
  selectedSrc: readonly [number, number] | null;
  onSelect(event: ChordEvent): void;
}

interface Block {
  key: string;
  event: ChordEvent;
  start: number;
  duration: number;
  /** Later passes of the progression and `%` copies show the chord but can't be edited. */
  editable: boolean;
}

function blocksFor(events: ChordEvent[], spanTicks: number, loopTicks: number): Block[] {
  const seen = new Set<string>();
  const blocks: Block[] = [];
  for (let offset = 0; spanTicks > 0 && offset < loopTicks; offset += spanTicks) {
    for (const event of events) {
      const start = event.start + offset;
      if (start >= loopTicks) continue;
      const id = `${event.src[0]}:${event.src[1]}`;
      const editable = offset === 0 && !seen.has(id);
      if (offset === 0) seen.add(id);
      blocks.push({
        key: `${offset}:${event.start}:${id}`,
        event,
        start,
        duration: Math.min(event.duration, loopTicks - start),
        editable,
      });
    }
  }
  return blocks;
}

/** The chord blocks row. It uses the shared timeline view, so its bars line up with the piano roll. */
export function ChordBlocks(p: Props) {
  const px = (ticks: number) => (ticks / PPQ) * p.pxPerBeat;
  const barPx = p.beatsPerBar * p.pxPerBeat;
  return (
    <div
      className={styles.blocks}
      data-testid="chord-blocks"
      style={{
        width: px(p.loopTicks - p.scrollTick),
        backgroundSize: `${barPx}px 100%`,
        backgroundPosition: `${-px(p.scrollTick)}px 0`,
      }}
    >
      {blocksFor(p.events, p.spanTicks, p.loopTicks).map((b, i) => {
        const selected =
          b.editable &&
          p.selectedSrc !== null &&
          p.selectedSrc[0] === b.event.src[0] &&
          p.selectedSrc[1] === b.event.src[1];
        return (
          <button
            key={b.key}
            type="button"
            data-testid={`chord-block-${i}`}
            data-selected={selected || undefined}
            aria-pressed={b.editable ? selected : undefined}
            disabled={!b.editable}
            className={[styles.block, b.editable ? '' : styles.ghost].join(' ')}
            style={{ left: px(b.start - p.scrollTick), width: Math.max(px(b.duration) - 2, 4) }}
            title={b.editable ? 'Select to replace (click a chord below) or remove (⌫)' : undefined}
            onClick={() => p.onSelect(b.event)}
          >
            {b.event.symbol}
          </button>
        );
      })}
    </div>
  );
}
