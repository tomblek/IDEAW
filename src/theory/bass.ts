// Auto-bass (stream H): a bass line from the chord events, as plain notes for a note track.
import { type Midi, type Note, PPQ, type Tick } from '@/model';
import type { Progression } from './types';
import { bassPitch } from './voicing';

export type BassStyle = 'root-whole' | 'root-8ths' | 'root-fifth';
export const BASS_STYLES: readonly BassStyle[] = ['root-whole', 'root-8ths', 'root-fifth'];

const BASS_VELOCITY = 95;
const EIGHTH = PPQ / 2;
const FIFTH = 7;

/**
 * Notes (without ids) for the progression played once. The root is the slash bass when there is one, in the
 * one-octave window [E2, D#3] (as the chord track's own bass). `root-fifth` alternates root and the fifth above it every beat.
 */
export function generateBass(
  prog: Pick<Progression, 'events'>,
  style: BassStyle,
): Omit<Note, 'id'>[] {
  const notes: Omit<Note, 'id'>[] = [];
  for (const event of prog.events) {
    const root: Midi = bassPitch(event);
    const end: Tick = event.start + event.duration;
    const step = style === 'root-whole' ? event.duration : style === 'root-8ths' ? EIGHTH : PPQ;
    for (let i = 0, at = event.start; at < end; i++, at += step) {
      notes.push({
        pitch: style === 'root-fifth' && i % 2 === 1 ? root + FIFTH : root,
        start: at,
        duration: Math.min(step, end - at),
        velocity: BASS_VELOCITY,
      });
    }
  }
  return notes;
}

/** Repeat notes of a `span`-tick progression to fill `length` ticks; the last note is cut at the end. */
export function loopNotes<T extends Omit<Note, 'id'>>(notes: T[], span: Tick, length: Tick): T[] {
  const out: T[] = [];
  for (let offset = 0; span > 0 && offset < length; offset += span) {
    for (const n of notes) {
      const start = n.start + offset;
      if (start >= length) continue;
      out.push({ ...n, start, duration: Math.min(n.duration, length - start) });
    }
  }
  return out;
}
