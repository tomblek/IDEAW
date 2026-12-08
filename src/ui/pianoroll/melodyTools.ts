// Pure melody helpers for the piano roll: scale math and selection tools. No React, no store.
// Tools return changes for `updateNotes` (or new notes for `addNotes`); null means "nothing to do".
import { LIMITS, type Midi, type Note, type PitchClass, PPQ, type Tick } from '@/model';

export type NoteChange = Pick<Note, 'id'> & Partial<Omit<Note, 'id'>>;
export type NewNote = Omit<Note, 'id'>;

const inRange = (p: Midi) => p >= LIMITS.minPitch && p <= LIMITS.maxPitch;

/** Nearest in-key pitch to `pitch` (ties go down). Stays on the keyboard. */
export function snapToScale(pitch: Midi, scale: ReadonlySet<PitchClass>): Midi {
  if (scale.size === 0) return pitch;
  for (let d = 0; d <= 6; d++) {
    for (const p of [pitch - d, pitch + d]) {
      if (inRange(p) && scale.has(((p % 12) + 12) % 12)) return p;
    }
  }
  return pitch;
}

/**
 * Move `pitch` by `steps` scale degrees. An out-of-key pitch first counts as sitting between its neighbours,
 * so +1 goes to the next in-key pitch above it and -1 to the next one below. Null when it would leave the keyboard.
 */
export function stepInScale(
  pitch: Midi,
  steps: number,
  scale: ReadonlySet<PitchClass>,
): Midi | null {
  if (scale.size === 0 || steps === 0) return pitch;
  const dir = steps > 0 ? 1 : -1;
  let p = pitch;
  for (let left = Math.abs(steps); left > 0; left--) {
    do p += dir;
    while (inRange(p) && !scale.has(((p % 12) + 12) % 12));
    if (!inRange(p)) return null;
  }
  return p;
}

/**
 * Adjust a drag's semitone shift so the grabbed note lands in key; the rest of the selection keeps its
 * offsets (a chord stays a chord). Falls back to the plain shift if that would leave the keyboard.
 */
export function snapMoveToScale(
  notes: readonly Pick<Note, 'pitch'>[],
  anchor: Pick<Note, 'pitch'>,
  dPitch: number,
  scale: ReadonlySet<PitchClass>,
): number {
  const snapped = snapToScale(anchor.pitch + dPitch, scale) - anchor.pitch;
  return notes.every((n) => inRange(n.pitch + snapped)) ? snapped : dPitch;
}

const earliest = (notes: readonly Note[]): Note | undefined =>
  [...notes].sort((a, b) => a.start - b.start || a.pitch - b.pitch)[0];

/** Every selected note up or down by `steps` scale degrees. All-or-nothing: null if any would leave the keyboard. */
export function transposeByScale(
  notes: readonly Note[],
  steps: number,
  scale: ReadonlySet<PitchClass>,
): NoteChange[] | null {
  const out: NoteChange[] = [];
  for (const n of notes) {
    const p = stepInScale(n.pitch, steps, scale);
    if (p === null) return null;
    out.push({ id: n.id, pitch: p });
  }
  return out.length > 0 ? out : null;
}

/** Mirror the selection in time: the last note ends where the first began, and vice versa. */
export function reverseNotes(notes: readonly Note[]): NoteChange[] | null {
  if (notes.length === 0) return null;
  const first = Math.min(...notes.map((n) => n.start));
  const last = Math.max(...notes.map((n) => n.start + n.duration));
  return notes.map((n) => ({ id: n.id, start: first + last - (n.start + n.duration) }));
}

/**
 * Mirror the pitches around the first note (earliest start, lowest on a tie): intervals flip direction.
 * With `scale`, results are pulled onto the key afterwards. Null if any note would leave the keyboard.
 */
export function invertAroundFirst(
  notes: readonly Note[],
  scale?: ReadonlySet<PitchClass>,
): NoteChange[] | null {
  const axis = earliest(notes);
  if (!axis) return null;
  const out: NoteChange[] = [];
  for (const n of notes) {
    let p = 2 * axis.pitch - n.pitch;
    if (!inRange(p)) return null;
    if (scale) p = snapToScale(p, scale);
    out.push({ id: n.id, pitch: p });
  }
  return out;
}

/**
 * Double (factor 2) or halve (factor 0.5) the durations. Doubling never runs past the loop end;
 * halving never goes below 1 tick. Null when nothing would change.
 */
export function scaleDurations(
  notes: readonly Note[],
  factor: 2 | 0.5,
  loop: Tick,
): NoteChange[] | null {
  const out: NoteChange[] = [];
  for (const n of notes) {
    const wanted = Math.max(1, Math.round(n.duration * factor));
    const duration = Math.max(1, Math.min(wanted, Math.max(1, loop - n.start)));
    if (duration !== n.duration) out.push({ id: n.id, duration });
  }
  return out.length > 0 ? out : null;
}

/**
 * Copy the selection forward, again and again, until the loop is full. One copy spans the selection's
 * first start to its last end, rounded up to a whole beat. Copies that start past the loop are dropped; the last
 * one is trimmed to the loop end. Returns only the new notes (empty when nothing fits).
 */
export function repeatToFill(notes: readonly Note[], loop: Tick): NewNote[] {
  if (notes.length === 0) return [];
  const first = Math.min(...notes.map((n) => n.start));
  const last = Math.max(...notes.map((n) => n.start + n.duration));
  const unit = Math.max(PPQ, Math.ceil((last - first) / PPQ) * PPQ);
  const out: NewNote[] = [];
  for (let k = 1; first + k * unit < loop; k++) {
    for (const n of notes) {
      const start = n.start + k * unit;
      if (start >= loop) continue;
      out.push({
        pitch: n.pitch,
        start,
        duration: Math.min(n.duration, loop - start),
        velocity: n.velocity,
      });
    }
  }
  return out;
}

/** Note length presets for the toolbar; `null` follows the snap step. */
export const LENGTH_PRESETS: ReadonlyArray<{ id: string; label: string; ticks: Tick | null }> = [
  { id: 'snap', label: 'Snap', ticks: null },
  { id: '16', label: '1/16', ticks: PPQ / 4 },
  { id: '8', label: '1/8', ticks: PPQ / 2 },
  { id: '4', label: '1/4', ticks: PPQ },
  { id: '2', label: '1/2', ticks: PPQ * 2 },
  { id: '1', label: '1/1', ticks: PPQ * 4 },
];
