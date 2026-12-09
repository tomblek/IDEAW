import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type GridId, LIMITS, loopTicks, type Note, type NoteTrack, PPQ, type Tick } from '@/model';
import { useApp } from '@/store';
import {
  harmonizeMelody,
  parseProgression,
  pitchName,
  scalePitchClasses,
  spliceBars,
} from '@/theory';
import { Button, useEngine, useEngineState } from '@/ui/common';
import { BarStrip } from './BarStrip';
import { chordGhosts } from './chordGhosts';
import {
  defaultCenterPitch,
  GUTTER_W,
  gridLines,
  hitTest,
  moveDelta,
  noteRect,
  notesInBand,
  pitchToY,
  ROLL_HEIGHT,
  ROW_H,
  resizeDelta,
  resizedDuration,
  scrollTopFor,
  snapFloor,
  type TimeView,
  tickToX,
  xToTick,
  yToPitch,
} from './geometry';
import { harmonyRange, melodySignature, rootBefore } from './harmony';
import {
  invertAroundFirst,
  LENGTH_PRESETS,
  type NoteChange,
  repeatToFill,
  reverseNotes,
  scaleDurations,
  snapMoveToScale,
  snapToScale,
  transposeByScale,
} from './melodyTools';
import styles from './PianoRoll.module.css';
import { SNAP_OPTIONS, snapTicks, useRoll } from './viewState';

const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);
const PITCHES = Array.from(
  { length: LIMITS.maxPitch - LIMITS.minPitch + 1 },
  (_, i) => LIMITS.maxPitch - i,
);
const DRAG_THRESHOLD_PX = 3;
const ZOOM_MIN = 12;
const ZOOM_MAX = 160;

interface PaintCell {
  start: Tick;
  pitch: number;
  duration: Tick;
}

type Preview =
  | { kind: 'paint'; cells: PaintCell[] }
  | { kind: 'move'; ids: ReadonlySet<string>; dTick: number; dPitch: number }
  | { kind: 'resize'; ids: ReadonlySet<string>; dDur: number }
  | { kind: 'band'; x0: number; y0: number; x1: number; y1: number };

/** What the pointer is doing between pointerdown and pointerup (a ref: no re-render per event). */
type Session =
  | { kind: 'paint'; len: Tick; last: Tick; cells: PaintCell[] }
  | {
      kind: 'move' | 'resize';
      origin: { x: number; y: number };
      anchor: Note;
      notes: Note[];
      /** Set when a plain click on an already selected note should collapse the selection to it. */
      collapseTo: string | null;
      moved: boolean;
      lastPitch: number;
    }
  | {
      kind: 'empty';
      origin: { x: number; y: number };
      additive: boolean;
      base: string[];
      moved: boolean;
    };

export function PianoRoll() {
  const track = useApp((s) => s.sketch.tracks.find((t) => t.id === s.selectedTrackId));
  return (
    <section className={styles.roll} data-testid="piano-roll" aria-label="Piano roll">
      {track?.kind === 'notes' ? (
        <Roll key={track.id} track={track} />
      ) : (
        <p className={styles.empty}>Select a note track (Melody or Bass) to edit its notes.</p>
      )}
    </section>
  );
}

function Roll({ track }: { track: NoteTrack }) {
  const engine = useEngine();
  const engineState = useEngineState();
  const actions = useApp((s) => s.actions);
  const view = useApp((s) => s.view);
  const beatsPerBar = useApp((s) => s.sketch.beatsPerBar);
  const lengthBars = useApp((s) => s.sketch.lengthBars);
  const key = useApp((s) => s.sketch.key);
  const loop = loopTicks({ beatsPerBar, lengthBars });
  const { snap, selection, bars, scaleSnap, draw, ghosts: showGhosts, lastLength } = useRoll();
  const grid = snapTicks(snap);
  const inKey = useMemo(() => new Set(scalePitchClasses(key)), [key]);
  const chordText = useApp((s) => {
    const t = s.sketch.tracks.find((x) => x.kind === 'chords');
    return t?.kind === 'chords' ? t.text : null;
  });
  const chordTrackId = useApp((s) => s.sketch.tracks.find((x) => x.kind === 'chords')?.id ?? null);
  /** The last "Chords" take: pressing again on the same bars and melody rerolls with the next seed. */
  const [take, setTake] = useState<{ sig: string; seed: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const playheadRef = useRef<SVGLineElement>(null);
  const session = useRef<Session | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [width, setWidth] = useState(800);

  // Latest values for event handlers, so they never close over stale notes or view.
  const live = useRef({ notes: track.notes, view, grid, loop, scaleSnap, draw, scale: inKey });
  live.current = { notes: track.notes, view, grid, loop, scaleSnap, draw, scale: inKey };

  const selected = useMemo(() => {
    const ids = new Set(track.notes.map((n) => n.id));
    return new Set(selection.filter((id) => ids.has(id)));
  }, [selection, track.notes]);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const tonic = key.tonic;

  // Fresh selection per track; vertical scroll remembered per track (melody ≈ C5, bass ≈ C2).
  useEffect(() => {
    useRoll.getState().select([]);
    const el = scrollRef.current;
    if (!el) return;
    const saved = useRoll.getState().scrollTop[track.id];
    el.scrollTop =
      saved ?? scrollTopFor(defaultCenterPitch(track.instrument), el.clientHeight || 300);
  }, [track.id, track.instrument]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(0, el.clientWidth - GUTTER_W)));
    ro.observe(el);
    setWidth(Math.max(0, el.clientWidth - GUTTER_W));
    return () => ro.disconnect();
  }, []);

  // Wheel: ctrl = zoom, shift or sideways = scroll time. Native listener so we can preventDefault.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { setView } = useApp.getState().actions;
      const v = useApp.getState().view;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const px = Math.min(
          ZOOM_MAX,
          Math.max(ZOOM_MIN, v.pxPerBeat * (e.deltaY < 0 ? 1.15 : 1 / 1.15)),
        );
        setView({ pxPerBeat: px });
      } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
        const max = Math.max(0, live.current.loop - PPQ);
        setView({
          scrollTick: Math.min(max, Math.max(0, v.scrollTick + (dx / v.pxPerBeat) * PPQ)),
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Playhead: polled from the engine, one element moved directly (D-009). Never React state.
  useEffect(() => {
    const line = playheadRef.current;
    if (!line) return;
    if (engineState !== 'playing') {
      line.style.display = 'none';
      return;
    }
    let raf = 0;
    const tick = () => {
      const x = tickToX(engine.getPositionTicks(), useApp.getState().view);
      line.setAttribute('x1', String(x));
      line.setAttribute('x2', String(x));
      line.style.display = x < 0 ? 'none' : '';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, engineState]);

  // Alt+1..4 pick the snap; Alt+S / Alt+D / Alt+G toggle scale snap, draw mode and chord ghosts;
  // Alt+H writes chords from the melody.
  // From anywhere except a text box.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const roll = useRoll.getState();
      const toggle: Record<string, () => void> = {
        KeyS: () => roll.setScaleSnap(!roll.scaleSnap),
        KeyD: () => roll.setDraw(!roll.draw),
        KeyG: () => roll.setGhosts(!roll.ghosts),
        KeyH: () => harmonizeRef.current(),
      };
      const run = toggle[e.code];
      if (run) {
        e.preventDefault();
        run();
        return;
      }
      const opt = SNAP_OPTIONS[Number(e.code.replace('Digit', '')) - 1];
      if (!opt) return;
      e.preventDefault();
      roll.setSnap(opt.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const audition = useCallback(
    (pitch: number) => engine.previewNote(track.id, pitch, PPQ / 2),
    [engine, track.id],
  );

  /** The pitch a pointer row means, pulled into key when scale snap is on. */
  const pitchFor = (pitch: number) =>
    live.current.scaleSnap ? snapToScale(pitch, live.current.scale) : pitch;

  /** Draw mode: paint every free snap step the pointer has crossed since the last painted cell. */
  const paintTo = (s: Extract<Session, { kind: 'paint' }>, p: { x: number; y: number }) => {
    const { view: v, grid: g, loop: l } = live.current;
    const target = snapFloor(xToTick(p.x, v), g);
    const dir = target >= s.last ? 1 : -1;
    const pitch = pitchFor(yToPitch(p.y));
    let added = false;
    for (let t = s.last; dir * t <= dir * target; t += dir * Math.max(g, 1)) {
      const start = snapFloor(t, g);
      if (start < 0 || start >= l) continue;
      if (s.cells.some((c) => start < c.start + s.len && c.start < start + s.len)) continue;
      s.cells.push({ start, pitch, duration: Math.min(s.len, l - start) });
      added = true;
    }
    s.last = target;
    if (added) {
      audition(pitch);
      setPreview({ kind: 'paint', cells: [...s.cells] });
    }
  };

  /** Pointer position in timeline x (0 = left of the note area) and row y. */
  const local = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0) - GUTTER_W, y: e.clientY - (r?.top ?? 0) };
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    scrollRef.current?.focus({ preventScroll: true });
    const p = local(e);
    if (p.x < 0) {
      audition(yToPitch(p.y)); // click a piano key to hear it
      return;
    }
    const { notes, view: v } = live.current;
    const hit = hitTest(notes, p.x, p.y, v);
    const sel = useRoll.getState();
    if (hit && e.shiftKey) {
      sel.toggle(hit.id);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (hit) {
      const anchor = notes.find((n) => n.id === hit.id);
      if (!anchor) return;
      const wasSelected = selectedRef.current.has(hit.id);
      const ids = wasSelected ? [...selectedRef.current] : [hit.id];
      if (!wasSelected) sel.select(ids);
      audition(anchor.pitch);
      session.current = {
        kind: hit.part === 'body' ? 'move' : 'resize',
        origin: p,
        anchor,
        notes: notes.filter((n) => ids.includes(n.id)),
        collapseTo: wasSelected && ids.length > 1 ? hit.id : null,
        moved: false,
        lastPitch: anchor.pitch,
      };
    } else if (live.current.draw) {
      const s: Extract<Session, { kind: 'paint' }> = {
        kind: 'paint',
        len: Math.max(1, useRoll.getState().lastLength ?? live.current.grid),
        last: snapFloor(xToTick(p.x, v), live.current.grid),
        cells: [],
      };
      session.current = s;
      paintTo(s, p);
    } else {
      session.current = {
        kind: 'empty',
        origin: p,
        additive: e.shiftKey,
        base: e.shiftKey ? [...selectedRef.current] : [],
        moved: false,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const s = session.current;
    if (!s) return;
    const p = local(e);
    if (s.kind === 'paint') {
      paintTo(s, p);
      return;
    }
    const dx = p.x - s.origin.x;
    const dy = p.y - s.origin.y;
    if (!s.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    s.moved = true;
    const { view: v, grid: g, loop: l } = live.current;
    if (s.kind === 'empty') {
      setPreview({ kind: 'band', x0: s.origin.x, y0: s.origin.y, x1: p.x, y1: p.y });
      const inBand = notesInBand(live.current.notes, s.origin, p, v);
      useRoll.getState().select(s.additive ? [...new Set([...s.base, ...inBand])] : inBand);
    } else if (s.kind === 'move') {
      const moved = moveDelta(s.notes, s.anchor, dx, dy, v, g, l);
      const dTick = moved.dTick;
      const dPitch = live.current.scaleSnap
        ? snapMoveToScale(s.notes, s.anchor, moved.dPitch, live.current.scale)
        : moved.dPitch;
      setPreview({ kind: 'move', ids: new Set(s.notes.map((n) => n.id)), dTick, dPitch });
      if (s.anchor.pitch + dPitch !== s.lastPitch) {
        s.lastPitch = s.anchor.pitch + dPitch;
        audition(s.lastPitch);
      }
    } else {
      setPreview({
        kind: 'resize',
        ids: new Set(s.notes.map((n) => n.id)),
        dDur: resizeDelta(s.anchor, dx, v, g),
      });
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const s = session.current;
    session.current = null;
    const pv = preview;
    setPreview(null);
    if (!s) return;
    const sel = useRoll.getState();
    const { grid: g, loop: l } = live.current;

    if (s.kind === 'paint') {
      if (s.cells.length === 0) return;
      const ids = actions.addNotes(
        track.id,
        s.cells.map((c) => ({ ...c, velocity: 100 })),
      );
      sel.select(ids);
      return;
    }
    if (s.kind === 'empty') {
      if (s.moved) return; // the band already updated the selection
      const p = local(e);
      const start = snapFloor(xToTick(p.x, live.current.view), g);
      if (start < 0 || start >= l) {
        sel.select([]);
        return;
      }
      const pitch = pitchFor(yToPitch(p.y));
      const duration = Math.min(sel.lastLength ?? g, l - start);
      const [id] = actions.addNotes(track.id, [{ pitch, start, duration, velocity: 100 }]);
      sel.select(id ? [id] : []);
      audition(pitch);
      return;
    }
    if (!s.moved || !pv) {
      if (s.collapseTo) sel.select([s.collapseTo]);
      return;
    }
    // One undo step per drag (D-007), however many notes moved.
    if (pv.kind === 'move' && s.kind === 'move') {
      if (pv.dTick === 0 && pv.dPitch === 0) return;
      actions.beginGesture();
      actions.updateNotes(
        track.id,
        s.notes.map((n) => ({ id: n.id, start: n.start + pv.dTick, pitch: n.pitch + pv.dPitch })),
      );
      actions.endGesture();
    } else if (pv.kind === 'resize' && s.kind === 'resize') {
      const changes = s.notes.map((n) => ({
        id: n.id,
        duration: resizedDuration(n.duration, pv.dDur, g),
      }));
      sel.setLastLength(resizedDuration(s.anchor.duration, pv.dDur, g));
      if (pv.dDur === 0) return;
      actions.beginGesture();
      actions.updateNotes(track.id, changes);
      actions.endGesture();
    }
  };

  const onDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const p = local(e);
    const hit = p.x >= 0 ? hitTest(live.current.notes, p.x, p.y, live.current.view) : null;
    if (!hit) return;
    actions.deleteNotes(track.id, [hit.id]);
    useRoll.getState().select([]);
  };

  const selNotes = track.notes.filter((n) => selected.has(n.id));
  const applyChanges = (changes: NoteChange[] | null) => {
    if (changes) actions.updateNotes(track.id, changes);
  };
  const stepScale = (steps: number) => {
    const changes = transposeByScale(selNotes, steps, inKey);
    if (!changes) return;
    actions.updateNotes(track.id, changes);
    audition(Math.max(...changes.map((c) => c.pitch ?? 0)));
  };
  const reverse = () => applyChanges(reverseNotes(selNotes));
  const invert = () => applyChanges(invertAroundFirst(selNotes, scaleSnap ? inKey : undefined));
  const durations = (factor: 2 | 0.5) => applyChanges(scaleDurations(selNotes, factor, loop));
  const fill = () => {
    const added = repeatToFill(selNotes, loop);
    if (added.length === 0) return;
    const ids = actions.addNotes(track.id, added);
    useRoll.getState().select([...selNotes.map((n) => n.id), ...ids]);
  };

  // Chords from melody: the picked bars (bar strip, else the selected notes' bars) get chords that fit this
  // track's notes. Pressing again on the same bars and melody rerolls (next seed); a take that would not
  // change the text is skipped. Each press is one undo step.
  const range = harmonyRange(bars, selNotes, beatsPerBar, lengthBars);
  const rangeSig = range
    ? `${track.id}|${range[0]}-${range[1]}|${melodySignature(track.notes, range, beatsPerBar)}`
    : null;
  const rerolling = take !== null && take.sig === rangeSig;
  const harmonize = () => {
    if (!range || !rangeSig || chordTrackId === null || chordText === null) return;
    const prevRoot = rootBefore(chordText, beatsPerBar, range[0]);
    let seed = rerolling ? take.seed + 1 : 0;
    let next = chordText;
    for (let tries = 0; tries < 24; tries++, seed++) {
      const content = harmonizeMelody({
        notes: track.notes,
        key,
        beatsPerBar,
        fromBar: range[0],
        toBar: range[1],
        prevRoot,
        seed,
      });
      next = spliceBars(chordText, range[0], content, lengthBars);
      if (next !== chordText) break;
    }
    setTake({ sig: rangeSig, seed });
    if (next === chordText) return;
    actions.beginGesture();
    actions.setChordText(chordTrackId, next);
    actions.endGesture();
  };
  const barsLabel = range
    ? range[1] - range[0] > 1
      ? `bars ${range[0] + 1}–${range[1]}`
      : `bar ${range[0] + 1}`
    : '';
  const harmonizeTitle =
    chordTrackId === null
      ? 'Add a chord track first'
      : range
        ? `${rerolling ? 'Another take of the chords' : 'Write chords that fit this melody'} for ${barsLabel} (Alt H, undoable)`
        : 'Pick bars here (click or drag the bar numbers) or select notes, then write chords that fit them (Alt H)';
  const harmonizeRef = useRef(harmonize);
  harmonizeRef.current = harmonize;

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))
      return;
    const mod = e.ctrlKey || e.metaKey;
    const sel = selNotes;
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (mod && e.key.toLowerCase() === 'a') {
      handled();
      useRoll.getState().select(track.notes.map((n) => n.id));
      return;
    }
    if (e.key === 'Escape') {
      useRoll.getState().select([]);
      useRoll.getState().setBars(null);
      return;
    }
    if (e.altKey && !mod) {
      // Melody tools (matched on the physical key, so Alt-composed characters on a Mac don't matter).
      const tool: Record<string, () => void> = {
        ArrowUp: () => stepScale(1),
        ArrowDown: () => stepScale(-1),
        KeyR: reverse,
        KeyI: invert,
        BracketLeft: () => durations(0.5),
        BracketRight: () => durations(2),
        KeyF: fill,
      };
      const run = tool[e.code];
      if (run) {
        handled();
        if (sel.length > 0) run();
        return;
      }
    }
    if (sel.length === 0) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      handled();
      actions.deleteNotes(track.id, [...selected]);
      useRoll.getState().select([]);
    } else if (mod && e.key.toLowerCase() === 'd') {
      handled();
      const first = Math.min(...sel.map((n) => n.start));
      const last = Math.max(...sel.map((n) => n.start + n.duration));
      const offset = Math.ceil((last - first) / grid) * grid;
      const ids = actions.addNotes(
        track.id,
        sel.map((n) => ({
          pitch: n.pitch,
          start: n.start + offset,
          duration: n.duration,
          velocity: n.velocity,
        })),
      );
      useRoll.getState().select(ids);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      handled();
      if (scaleSnap && !e.shiftKey) {
        stepScale(e.key === 'ArrowUp' ? 1 : -1); // with scale snap on, a step is a scale degree
        return;
      }
      const step = (e.shiftKey ? 12 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      if (sel.some((n) => n.pitch + step < LIMITS.minPitch || n.pitch + step > LIMITS.maxPitch))
        return;
      actions.updateNotes(
        track.id,
        sel.map((n) => ({ id: n.id, pitch: n.pitch + step })),
      );
      const top = sel[sel.length - 1];
      if (top) audition(top.pitch + step);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      handled();
      const step = grid * (e.key === 'ArrowRight' ? 1 : -1);
      if (sel.some((n) => n.start + step < 0 || n.start + step >= loop)) return;
      actions.updateNotes(
        track.id,
        sel.map((n) => ({ id: n.id, start: n.start + step })),
      );
    }
  };

  const v: TimeView = view;
  const lines = useMemo(
    () => gridLines(v, width, beatsPerBar, grid, loop),
    [v, width, beatsPerBar, grid, loop],
  );
  const loopX = tickToX(loop, v);

  const ghostRects = useMemo(() => {
    if (!showGhosts || chordText === null) return [];
    const out: Array<{
      key: string;
      x: number;
      y: number;
      w: number;
      root: boolean;
      start: number;
    }> = [];
    chordGhosts(parseProgression(chordText, { beatsPerBar }).events, loop).forEach((g, i) => {
      const x = tickToX(g.start, v);
      const w = (g.duration / PPQ) * v.pxPerBeat;
      if (x + w < 0 || x > width) return;
      for (const p of PITCHES) {
        const pc = p % 12;
        if (g.pcs.has(pc))
          out.push({
            key: `${i}-${p}`,
            x,
            y: pitchToY(p),
            w,
            root: g.roots.has(pc),
            start: g.start,
          });
      }
    });
    return out;
  }, [showGhosts, chordText, beatsPerBar, loop, v, width]);

  /** Notes as drawn: dragged ones are shown at their preview position without touching the store. */
  const shown = (n: Note) => {
    if (preview?.kind === 'move' && preview.ids.has(n.id))
      return { ...n, start: n.start + preview.dTick, pitch: n.pitch + preview.dPitch };
    if (preview?.kind === 'resize' && preview.ids.has(n.id))
      return { ...n, duration: resizedDuration(n.duration, preview.dDur, grid) };
    return n;
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <h2 className={styles.title} title="click add · drag move · edge resize · Del delete">
          {track.name}
        </h2>
        <label className={styles.field}>
          Snap
          <select
            data-testid="roll-snap"
            value={snap}
            onChange={(e) => useRoll.getState().setSnap(e.target.value as GridId)}
          >
            {SNAP_OPTIONS.map((o, i) => (
              <option key={o.id} value={o.id}>
                {o.label} (Alt {i + 1})
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field} title="Zoom (Ctrl + wheel)">
          Zoom
          <input
            className={styles.zoom}
            data-testid="roll-zoom"
            type="range"
            min={ZOOM_MIN}
            max={ZOOM_MAX}
            value={view.pxPerBeat}
            onChange={(e) => actions.setView({ pxPerBeat: Number(e.target.value) })}
          />
        </label>
        <span className={styles.sep} />
        <Button
          pressed={scaleSnap}
          onClick={() => useRoll.getState().setScaleSnap(!scaleSnap)}
          title="Snap new and moved notes to the key (Alt S)"
          data-testid="roll-scale-snap"
        >
          Scale
        </Button>
        <Button
          pressed={draw}
          onClick={() => useRoll.getState().setDraw(!draw)}
          title="Draw mode: drag on empty space to paint notes (Alt D)"
          data-testid="roll-draw"
        >
          Draw
        </Button>
        <Button
          pressed={showGhosts}
          onClick={() => useRoll.getState().setGhosts(!showGhosts)}
          title="Tint the chord tones under each chord (Alt G)"
          data-testid="roll-ghosts"
        >
          Ghosts
        </Button>
        <label className={styles.field}>
          Length
          <select
            data-testid="roll-length"
            value={LENGTH_PRESETS.find((p) => p.ticks === lastLength)?.id ?? 'custom'}
            onChange={(e) =>
              useRoll
                .getState()
                .setLastLength(LENGTH_PRESETS.find((p) => p.id === e.target.value)?.ticks ?? null)
            }
          >
            {LENGTH_PRESETS.every((p) => p.ticks !== lastLength) && (
              <option value="custom" disabled>
                {Math.round(lastLength ?? 0)} ticks
              </option>
            )}
            {LENGTH_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <span className={styles.toolGroup}>
          <Button
            disabled={selNotes.length === 0}
            onClick={() => stepScale(1)}
            title="Up a scale step (Alt ↑)"
            aria-label="Up a scale step"
            data-testid="tool-step-up"
          >
            ↑
          </Button>
          <Button
            disabled={selNotes.length === 0}
            onClick={() => stepScale(-1)}
            title="Down a scale step (Alt ↓)"
            aria-label="Down a scale step"
            data-testid="tool-step-down"
          >
            ↓
          </Button>
          <Button
            disabled={selNotes.length === 0}
            onClick={reverse}
            title="Reverse in time (Alt R)"
            data-testid="tool-reverse"
          >
            Rev
          </Button>
          <Button
            disabled={selNotes.length === 0}
            onClick={invert}
            title="Invert around the first note (Alt I)"
            data-testid="tool-invert"
          >
            Inv
          </Button>
          <Button
            disabled={selNotes.length === 0}
            onClick={() => durations(2)}
            title="Double the lengths (Alt ])"
            data-testid="tool-double"
          >
            ×2
          </Button>
          <Button
            disabled={selNotes.length === 0}
            onClick={() => durations(0.5)}
            title="Halve the lengths (Alt [)"
            data-testid="tool-halve"
          >
            ÷2
          </Button>
          <Button
            disabled={selNotes.length === 0}
            onClick={fill}
            title="Repeat the selection to fill the loop (Alt F)"
            data-testid="tool-fill"
          >
            Fill
          </Button>
        </span>
      </div>
      <div className={styles.stripRow}>
        <BarStrip view={view} width={width} beatsPerBar={beatsPerBar} loopBars={lengthBars} />
        <div className={styles.stripTools}>
          {rerolling && (
            <span className={styles.take} data-testid="harmonize-take">
              take {take.seed + 1}
            </span>
          )}
          <Button
            className={styles.stripButton}
            disabled={!range || chordTrackId === null}
            onClick={harmonize}
            title={harmonizeTitle}
            data-testid="tool-harmonize"
          >
            {rerolling ? 'Reroll' : 'Chords'}
          </Button>
        </div>
      </div>
      <div
        ref={scrollRef}
        className={styles.scroll}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the roll takes keyboard focus for note shortcuts
        tabIndex={0}
        role="application"
        aria-label={`${track.name} notes`}
        data-testid="roll-scroll"
        onKeyDown={onKeyDown}
        onScroll={(e) => useRoll.getState().setScrollTop(track.id, e.currentTarget.scrollTop)}
      >
        <svg
          ref={svgRef}
          className={styles.svg}
          width="100%"
          height={ROLL_HEIGHT}
          data-testid="roll-svg"
          role="img"
          aria-label={`${track.name} piano roll`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            session.current = null;
            setPreview(null);
          }}
          onDoubleClick={onDoubleClick}
        >
          <g transform={`translate(${GUTTER_W} 0)`}>
            <clipPath id="roll-clip">
              <rect x={0} y={0} width={Math.max(0, width)} height={ROLL_HEIGHT} />
            </clipPath>
            <g clipPath="url(#roll-clip)">
              {PITCHES.map((p) => {
                const pc = p % 12;
                const cls = [
                  styles.row,
                  BLACK_KEYS.has(pc) ? styles.rowBlack : '',
                  inKey.has(pc) ? styles.rowInKey : '',
                  pc === tonic ? styles.rowTonic : '',
                ].join(' ');
                return (
                  <rect
                    key={p}
                    className={cls}
                    x={0}
                    y={pitchToY(p)}
                    width={width}
                    height={ROW_H}
                    data-in-key={inKey.has(pc)}
                  />
                );
              })}
              {ghostRects.map((g) => (
                <rect
                  key={g.key}
                  className={g.root ? styles.ghostRoot : styles.ghost}
                  data-testid="roll-ghost"
                  data-start={g.start}
                  data-pitch={108 - g.y / ROW_H}
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={ROW_H}
                />
              ))}
              {bars && (
                <rect
                  className={styles.barSel}
                  x={tickToX(bars[0] * beatsPerBar * PPQ, v)}
                  y={0}
                  width={((bars[1] - bars[0]) * beatsPerBar * PPQ * v.pxPerBeat) / PPQ}
                  height={ROLL_HEIGHT}
                />
              )}
              <path
                className={styles.lineSub}
                d={lines.subs.map((x) => `M${x} 0V${ROLL_HEIGHT}`).join('')}
              />
              <path
                className={styles.lineBeat}
                d={lines.beats.map((x) => `M${x} 0V${ROLL_HEIGHT}`).join('')}
              />
              <path
                className={styles.lineBar}
                d={lines.bars.map((x) => `M${x} 0V${ROLL_HEIGHT}`).join('')}
              />
              {loopX < width && (
                <>
                  <rect
                    className={styles.pastLoop}
                    x={Math.max(0, loopX)}
                    y={0}
                    width={width - Math.max(0, loopX)}
                    height={ROLL_HEIGHT}
                  />
                  <line
                    className={styles.loopEnd}
                    data-testid="roll-loop-end"
                    x1={loopX}
                    x2={loopX}
                    y1={0}
                    y2={ROLL_HEIGHT}
                  />
                </>
              )}
              {track.notes.map((n) => {
                const d = shown(n);
                const r = noteRect(d, v);
                return (
                  <NoteRect
                    key={n.id}
                    id={n.id}
                    pitch={d.pitch}
                    start={d.start}
                    duration={d.duration}
                    x={r.x}
                    y={r.y}
                    w={r.w}
                    selected={selected.has(n.id)}
                    pastLoop={d.start >= loop}
                  />
                );
              })}
              {preview?.kind === 'paint' &&
                preview.cells.map((c) => {
                  const r = noteRect(c, v);
                  return (
                    <rect
                      key={c.start}
                      className={styles.paint}
                      x={r.x}
                      y={r.y + 1}
                      width={r.w}
                      height={ROW_H - 2}
                      rx={2}
                    />
                  );
                })}
              {preview?.kind === 'band' && (
                <rect
                  className={styles.band}
                  x={Math.min(preview.x0, preview.x1)}
                  y={Math.min(preview.y0, preview.y1)}
                  width={Math.abs(preview.x1 - preview.x0)}
                  height={Math.abs(preview.y1 - preview.y0)}
                />
              )}
              <line
                ref={playheadRef}
                className={styles.playhead}
                data-testid="roll-playhead"
                y1={0}
                y2={ROLL_HEIGHT}
                style={{ display: 'none' }}
              />
            </g>
          </g>
          <g data-testid="roll-gutter">
            {PITCHES.map((p) => {
              const black = BLACK_KEYS.has(p % 12);
              return (
                <g key={p}>
                  <rect
                    className={black ? styles.keyBlack : styles.keyWhite}
                    x={0}
                    y={pitchToY(p)}
                    width={GUTTER_W}
                    height={ROW_H}
                  />
                  {p % 12 === 0 && (
                    <text
                      className={styles.keyLabel}
                      x={GUTTER_W - 4}
                      y={pitchToY(p) + ROW_H - 4}
                      textAnchor="end"
                    >
                      {pitchName(p)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}

interface NoteRectProps {
  id: string;
  pitch: number;
  start: number;
  duration: number;
  x: number;
  y: number;
  w: number;
  selected: boolean;
  pastLoop: boolean;
}

/** Memoized: dragging one note re-renders only the notes whose props changed. */
const NoteRect = memo(function NoteRect(p: NoteRectProps) {
  const cls = [
    styles.note,
    p.selected ? styles.noteSelected : '',
    p.pastLoop ? styles.notePast : '',
  ].join(' ');
  return (
    <g
      className={cls}
      data-testid="roll-note"
      data-note-id={p.id}
      data-pitch={p.pitch}
      data-start={p.start}
      data-duration={p.duration}
      data-selected={p.selected}
    >
      <rect x={p.x} y={p.y + 1} width={p.w} height={ROW_H - 2} rx={2} />
      <rect className={styles.handle} x={p.x + p.w - 3} y={p.y + 1} width={3} height={ROW_H - 2} />
    </g>
  );
});
