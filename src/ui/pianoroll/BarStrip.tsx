// The bar strip above the piano roll: bar numbers, and a bar range to harmonize ("Chords from melody").
// Click a bar to pick it (click it again to clear), drag or Shift-click to pick a range.
import { useRef } from 'react';
import { PPQ } from '@/model';
import { GUTTER_W, type TimeView, tickToX, xToTick } from './geometry';
import { dragRange } from './harmony';
import styles from './PianoRoll.module.css';
import { useRoll } from './viewState';

export const STRIP_H = 24;

interface Props {
  view: TimeView;
  width: number;
  beatsPerBar: number;
  loopBars: number;
}

export function BarStrip({ view, width, beatsPerBar, loopBars }: Props) {
  const { bars } = useRoll();
  const drag = useRef<number | null>(null);
  const barTicks = beatsPerBar * PPQ;
  const barW = (barTicks / PPQ) * view.pxPerBeat;
  const first = Math.max(0, Math.floor(view.scrollTick / barTicks));
  const visible: number[] = [];
  for (let b = first; b < loopBars && tickToX(b * barTicks, view) < width; b++) visible.push(b);

  const barAt = (e: React.PointerEvent<SVGSVGElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left - GUTTER_W;
    return Math.floor(xToTick(x, view) / barTicks);
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const bar = barAt(e);
    if (bar < 0 || bar >= loopBars) return;
    const roll = useRoll.getState();
    if (e.shiftKey && roll.bars) {
      roll.setBars(dragRange(roll.bars[0], bar, loopBars));
      return;
    }
    if (roll.bars && roll.bars[0] === bar && roll.bars[1] === bar + 1) {
      roll.setBars(null);
      return;
    }
    roll.setBars([bar, bar + 1]);
    drag.current = bar;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.current === null) return;
    const next = dragRange(drag.current, barAt(e), loopBars);
    const cur = useRoll.getState().bars;
    if (!cur || cur[0] !== next[0] || cur[1] !== next[1]) useRoll.getState().setBars(next);
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <svg
      className={styles.strip}
      width="100%"
      height={STRIP_H}
      data-testid="roll-bars"
      role="img"
      aria-label={
        bars
          ? `Bars ${bars[0] + 1} to ${bars[1]} picked`
          : 'Bar numbers: click or drag to pick bars'
      }
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <title>Click or drag bar numbers to pick bars for "Chords" (Shift-click extends)</title>
      <g transform={`translate(${GUTTER_W} 0)`}>
        {bars && (
          <rect
            className={styles.stripSel}
            data-testid="roll-bars-sel"
            data-from={bars[0]}
            data-to={bars[1]}
            x={Math.max(0, tickToX(bars[0] * barTicks, view))}
            y={0}
            width={Math.max(
              0,
              tickToX(bars[1] * barTicks, view) - Math.max(0, tickToX(bars[0] * barTicks, view)),
            )}
            height={STRIP_H}
          />
        )}
        {visible.map((b) => {
          const x = tickToX(b * barTicks, view);
          return (
            <g key={b} data-testid="roll-bar" data-bar={b}>
              <rect className={styles.stripCell} x={x} y={0} width={barW} height={STRIP_H} />
              <text className={styles.stripLabel} x={Math.max(0, x) + 4} y={STRIP_H - 5}>
                {b + 1}
              </text>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
