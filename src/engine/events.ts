// Pure: turns the schedule into note-on/off events and works out what should be sounding at a
// given tick, so a live edit (D-010) can release orphans and start late notes without a restart.
import type { Id, Midi, Tick } from '@/model';
import type { ScheduledNote } from './types';

export interface NoteEvent {
  tick: Tick;
  type: 'on' | 'off';
  trackId: Id;
  pitch: Midi;
  velocity: number;
}

/**
 * The off event lands one tick before the note's nominal end. Back-to-back notes on the same
 * pitch (a chord change that keeps the root) then never depend on how the transport orders
 * two events at the same tick, and a note ending at the loop end is released inside the loop.
 */
export function offTick(n: ScheduledNote): Tick {
  return n.start + Math.max(1, n.duration - 1);
}

export function buildEvents(schedule: ScheduledNote[]): NoteEvent[] {
  const events: NoteEvent[] = [];
  for (const n of schedule) {
    events.push({
      tick: n.start,
      type: 'on',
      trackId: n.trackId,
      pitch: n.pitch,
      velocity: n.velocity,
    });
    events.push({ tick: offTick(n), type: 'off', trackId: n.trackId, pitch: n.pitch, velocity: 0 });
  }
  return events.sort(
    (a, b) => a.tick - b.tick || (a.type === b.type ? 0 : a.type === 'off' ? -1 : 1),
  );
}

export const noteKey = (trackId: Id, pitch: Midi): string => `${trackId}:${pitch}`;

/**
 * Notes whose on-event has fired by `tick` and whose off-event is still ahead. `tick` is the
 * transport's scheduling frontier (Tone's `Transport.ticks` already includes the look-ahead),
 * so everything at or before it has had its callback.
 */
export function soundingAt(schedule: ScheduledNote[], tick: Tick): ScheduledNote[] {
  return schedule.filter((n) => n.start <= tick && tick < offTick(n));
}

export interface Reconcile {
  /** Held voices that no longer belong to the schedule: release now. */
  release: Array<{ trackId: Id; pitch: Midi }>;
  /** Notes that should be sounding but are not (added or moved under the playhead): start now. */
  attack: ScheduledNote[];
}

/** `held` maps noteKey → the voice currently sounding, as tracked by the engine. */
export function reconcile(
  held: ReadonlyMap<string, { trackId: Id; pitch: Midi }>,
  schedule: ScheduledNote[],
  tick: Tick,
): Reconcile {
  const should = new Map<string, ScheduledNote>();
  for (const n of soundingAt(schedule, tick)) should.set(noteKey(n.trackId, n.pitch), n);
  const release = [...held].filter(([k]) => !should.has(k)).map(([, v]) => v);
  const attack = [...should].filter(([k]) => !held.has(k)).map(([, n]) => n);
  return { release, attack };
}
