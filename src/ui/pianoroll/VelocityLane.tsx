import { memo, useRef, useState } from 'react';
import type { Id, Note, Tick } from '@/model';
import { useApp } from '@/store';
import { GUTTER_W, type TimeView, tickToX } from './geometry';
import styles from './VelocityLane.module.css';
import {
  barRect,
  clampShift,
  dragToDelta,
  hitBar,
  LANE_H,
  VEL_MAX,
  velocityToY,
} from './velocityLane';
import { useRoll } from './viewState';

interface Props {
  trackId: Id;
  notes: readonly Note[];
  selected: ReadonlySet<Id>;
  view: TimeView;
  /** Width of the note area (the roll's, without the key gutter), so bars line up with notes. */
  width: number;
  loop: Tick;
  color: string;
  /** Hand keyboard focus back to the roll so its shortcuts keep working after a drag. */
  focusRoll: () => void;
}

interface Drag {
  originY: number;
  base: Map<Id, number>;
  moved: boolean;
}

/** A strip under the notes: one bar per note, drag to set velocity (the selection shifts together). */
export function VelocityLane({
  trackId,
  notes,
  selected,
  view,
  width,
  loop,
  color,
  focusRoll,
}: Props) {
  const actions = useApp((s) => s.actions);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{ ids: ReadonlySet<Id>; delta: number } | null>(null);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0) - GUTTER_W, y: e.clientY - (r?.top ?? 0) };
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    focusRoll();
    const p = local(e);
    const id = p.x < 0 ? null : hitBar(notes, p.x, p.y, view);
    if (!id) return;
    const sel = useRoll.getState();
    if (e.shiftKey) {
      sel.toggle(id);
      return;
    }
    const ids = selected.has(id) ? [...selected] : [id];
    if (!selected.has(id)) sel.select(ids);
    drag.current = {
      originY: p.y,
      base: new Map(notes.filter((n) => ids.includes(n.id)).map((n) => [n.id, n.velocity])),
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const shiftFor = (d: Drag, y: number) =>
    clampShift([...d.base.values()], dragToDelta(y - d.originY));

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const delta = shiftFor(d, local(e).y);
    d.moved = d.moved || delta !== 0;
    setPreview({ ids: new Set(d.base.keys()), delta });
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    setPreview(null);
    if (!d?.moved) return;
    const delta = shiftFor(d, local(e).y);
    if (delta === 0) return;
    // One undo step per drag (D-025), however many notes moved.
    actions.beginGesture();
    actions.updateNotes(
      trackId,
      [...d.base].map(([id, v]) => ({ id, velocity: v + delta })),
    );
    actions.endGesture();
  };

  return (
    <div className={styles.lane} data-testid="velocity-lane">
      <svg
        ref={svgRef}
        className={styles.svg}
        width={GUTTER_W + Math.max(0, width)}
        height={LANE_H}
        role="img"
        aria-label="Velocity lane"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
          setPreview(null);
        }}
      >
        <g transform={`translate(${GUTTER_W} 0)`}>
          <clipPath id="vel-clip">
            <rect x={0} y={0} width={Math.max(0, width)} height={LANE_H} />
          </clipPath>
          <g clipPath="url(#vel-clip)">
            <rect className={styles.bg} x={0} y={0} width={Math.max(0, width)} height={LANE_H} />
            <line
              className={styles.guide}
              x1={0}
              x2={width}
              y1={velocityToY(VEL_MAX)}
              y2={velocityToY(VEL_MAX)}
            />
            <line
              className={styles.guide}
              x1={0}
              x2={width}
              y1={velocityToY(64)}
              y2={velocityToY(64)}
            />
            {tickToX(loop, view) < width && (
              <rect
                className={styles.pastLoop}
                x={Math.max(0, tickToX(loop, view))}
                y={0}
                width={width - Math.max(0, tickToX(loop, view))}
                height={LANE_H}
              />
            )}
            {notes.map((n) => {
              const v = preview?.ids.has(n.id) ? n.velocity + preview.delta : n.velocity;
              const r = barRect({ start: n.start, velocity: v }, view);
              if (r.x + r.w < 0 || r.x > width) return null;
              return (
                <Bar
                  key={n.id}
                  id={n.id}
                  velocity={v}
                  x={r.x}
                  y={r.y}
                  w={r.w}
                  h={r.h}
                  color={color}
                  selected={selected.has(n.id)}
                  pastLoop={n.start >= loop}
                />
              );
            })}
          </g>
        </g>
        <rect className={styles.gutterBg} x={0} y={0} width={GUTTER_W} height={LANE_H} />
        <text className={styles.label} x={GUTTER_W - 4} y={14} textAnchor="end">
          Velocity
        </text>
      </svg>
    </div>
  );
}

interface BarProps {
  id: Id;
  velocity: number;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  selected: boolean;
  pastLoop: boolean;
}

const Bar = memo(function Bar(p: BarProps) {
  const cls = [styles.bar, p.selected ? styles.barSelected : '', p.pastLoop ? styles.barPast : '']
    .filter(Boolean)
    .join(' ');
  return (
    <rect
      className={cls}
      data-testid="velocity-bar"
      data-note-id={p.id}
      data-velocity={p.velocity}
      data-selected={p.selected}
      x={p.x}
      y={p.y}
      width={p.w}
      height={p.h}
      rx={1.5}
      fill={p.color}
    />
  );
});
