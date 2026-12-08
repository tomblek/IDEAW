import { describe, expect, it } from 'vitest';
import { type Note, PPQ } from '@/model';
import { chordGhosts } from './chordGhosts';
import {
  invertAroundFirst,
  repeatToFill,
  reverseNotes,
  scaleDurations,
  snapMoveToScale,
  snapToScale,
  stepInScale,
  transposeByScale,
} from './melodyTools';

const C_MAJOR = new Set([0, 2, 4, 5, 7, 9, 11]);
const A_MINOR = C_MAJOR; // same pitch classes
const D_MAJOR = new Set([2, 4, 6, 7, 9, 11, 1]);
const LOOP = PPQ * 16;

const note = (id: string, pitch: number, start: number, duration = PPQ, velocity = 100): Note => ({
  id,
  pitch,
  start,
  duration,
  velocity,
});

describe('snapToScale', () => {
  it('leaves in-key pitches alone', () => {
    for (const p of [60, 62, 64, 65, 67, 69, 71, 72]) expect(snapToScale(p, C_MAJOR)).toBe(p);
  });
  it('pulls out-of-key pitches to the nearest in-key one, ties down', () => {
    expect(snapToScale(61, C_MAJOR)).toBe(60); // C#: C and D both 1 away → down
    expect(snapToScale(63, C_MAJOR)).toBe(62); // D#
    expect(snapToScale(66, C_MAJOR)).toBe(65); // F#
    expect(snapToScale(68, C_MAJOR)).toBe(67); // G#
    expect(snapToScale(70, C_MAJOR)).toBe(69); // A#
  });
  it('follows the key', () => {
    expect(snapToScale(60, D_MAJOR)).toBe(59); // C natural is out of D major: B (1) vs C# (1) → B
    expect(snapToScale(65, D_MAJOR)).toBe(64); // F natural → E
  });
  it('an empty scale changes nothing', () => {
    expect(snapToScale(61, new Set())).toBe(61);
  });
});

describe('snapMoveToScale', () => {
  it('lands the grabbed note in key and keeps the others at the same offset', () => {
    const notes = [{ pitch: 60 }, { pitch: 64 }];
    expect(snapMoveToScale(notes, { pitch: 60 }, 1, C_MAJOR)).toBe(0); // C# → C
    expect(snapMoveToScale(notes, { pitch: 60 }, 3, C_MAJOR)).toBe(2); // D# → D
    expect(snapMoveToScale(notes, { pitch: 60 }, 2, C_MAJOR)).toBe(2);
  });
  it('falls back to the plain shift at the edge of the keyboard', () => {
    expect(snapMoveToScale([{ pitch: 21 }, { pitch: 22 }], { pitch: 22 }, 0, C_MAJOR)).toBe(0);
  });
});

describe('stepInScale', () => {
  it('walks scale degrees, crossing octaves', () => {
    expect(stepInScale(60, 1, C_MAJOR)).toBe(62);
    expect(stepInScale(64, 1, C_MAJOR)).toBe(65); // E → F is a half step
    expect(stepInScale(71, 1, C_MAJOR)).toBe(72);
    expect(stepInScale(60, -1, C_MAJOR)).toBe(59);
    expect(stepInScale(60, 7, C_MAJOR)).toBe(72);
    expect(stepInScale(60, -7, C_MAJOR)).toBe(48);
  });
  it('moves out-of-key pitches to the next in-key one in that direction', () => {
    expect(stepInScale(61, 1, C_MAJOR)).toBe(62);
    expect(stepInScale(61, -1, C_MAJOR)).toBe(60);
  });
  it('is null when it would leave the keyboard', () => {
    expect(stepInScale(108, 1, C_MAJOR)).toBeNull();
    expect(stepInScale(21, -1, A_MINOR)).toBeNull();
  });
});

describe('transposeByScale', () => {
  it('moves each note by the same number of degrees', () => {
    const notes = [note('a', 60, 0), note('b', 64, PPQ), note('c', 67, 2 * PPQ)];
    expect(transposeByScale(notes, 1, C_MAJOR)).toEqual([
      { id: 'a', pitch: 62 },
      { id: 'b', pitch: 65 },
      { id: 'c', pitch: 69 },
    ]);
  });
  it('is all-or-nothing at the edge of the keyboard', () => {
    expect(transposeByScale([note('a', 60, 0), note('b', 108, 0)], 1, C_MAJOR)).toBeNull();
  });
  it('does nothing for an empty selection', () => {
    expect(transposeByScale([], 1, C_MAJOR)).toBeNull();
  });
});

describe('reverseNotes', () => {
  it('mirrors the selection inside its own span', () => {
    // a: 0–1 beat, b: 1–1.5 beats, c: 2–4 beats → span 0–4 beats
    const notes = [
      note('a', 60, 0, PPQ),
      note('b', 62, PPQ, PPQ / 2),
      note('c', 64, 2 * PPQ, 2 * PPQ),
    ];
    expect(reverseNotes(notes)).toEqual([
      { id: 'a', start: 3 * PPQ },
      { id: 'b', start: 2.5 * PPQ },
      { id: 'c', start: 0 },
    ]);
  });
  it('reversing twice restores the original starts', () => {
    const notes = [note('a', 60, PPQ, PPQ), note('b', 62, 3 * PPQ, PPQ / 2)];
    const once = reverseNotes(notes) ?? [];
    const moved = notes.map((n) => ({ ...n, ...once.find((c) => c.id === n.id) }));
    const twice = reverseNotes(moved) ?? [];
    expect(twice.map((c) => c.start)).toEqual(notes.map((n) => n.start));
  });
  it('a single note stays where it is', () => {
    expect(reverseNotes([note('a', 60, PPQ)])).toEqual([{ id: 'a', start: PPQ }]);
  });
});

describe('invertAroundFirst', () => {
  const motif = [note('a', 60, 0), note('b', 64, PPQ), note('c', 62, 2 * PPQ)];
  it('flips the intervals around the earliest note', () => {
    expect(invertAroundFirst(motif)).toEqual([
      { id: 'a', pitch: 60 },
      { id: 'b', pitch: 56 },
      { id: 'c', pitch: 58 },
    ]);
  });
  it('picks the earliest note, not the first in the array', () => {
    expect(invertAroundFirst([motif[1] as Note, motif[0] as Note])).toEqual([
      { id: 'b', pitch: 56 },
      { id: 'a', pitch: 60 },
    ]);
  });
  it('can pull the result onto the key', () => {
    expect(invertAroundFirst(motif, C_MAJOR)).toEqual(
      [
        { id: 'a', pitch: 60 },
        { id: 'b', pitch: 56 }, // 56 = G#3 → G3 (55)
        { id: 'c', pitch: 58 }, // A#3 → A3 (57)
      ].map((c) => ({ ...c, pitch: snapToScale(c.pitch, C_MAJOR) })),
    );
  });
  it('is null when a note would fall off the keyboard', () => {
    expect(invertAroundFirst([note('a', 25, 0), note('b', 100, PPQ)])).toBeNull();
  });
});

describe('scaleDurations', () => {
  it('doubles and halves', () => {
    const n = [note('a', 60, 0, PPQ)];
    expect(scaleDurations(n, 2, LOOP)).toEqual([{ id: 'a', duration: 2 * PPQ }]);
    expect(scaleDurations(n, 0.5, LOOP)).toEqual([{ id: 'a', duration: PPQ / 2 }]);
  });
  it('never runs past the loop end', () => {
    expect(scaleDurations([note('a', 60, LOOP - PPQ, PPQ)], 2, LOOP)).toBeNull();
    expect(scaleDurations([note('a', 60, LOOP - PPQ, PPQ * 0.75)], 2, LOOP)).toEqual([
      { id: 'a', duration: PPQ },
    ]);
  });
  it('never goes below one tick', () => {
    expect(scaleDurations([note('a', 60, 0, 1)], 0.5, LOOP)).toBeNull();
  });
});

describe('repeatToFill', () => {
  it('repeats a one-bar motif across a 4-bar loop', () => {
    const motif = [note('a', 60, 0, PPQ), note('b', 62, 3 * PPQ, PPQ)];
    const out = repeatToFill(motif, PPQ * 16);
    expect(out).toHaveLength(6);
    expect(out.map((n) => n.start)).toEqual([4, 7, 8, 11, 12, 15].map((b) => b * PPQ));
    expect(out.map((n) => n.pitch)).toEqual([60, 62, 60, 62, 60, 62]);
  });
  it('rounds the repeat unit up to a whole beat', () => {
    // Motif spans 0 – 2.5 beats → unit is 3 beats.
    const out = repeatToFill([note('a', 60, 0, PPQ), note('b', 62, 2 * PPQ, PPQ / 2)], PPQ * 9);
    expect(out.map((n) => n.start)).toEqual([3, 5, 6, 8].map((b) => b * PPQ));
  });
  it('starts from the selection, not from zero, and trims the last copy to the loop', () => {
    const out = repeatToFill([note('a', 60, 2 * PPQ, 2 * PPQ)], PPQ * 7);
    expect(out.map((n) => [n.start / PPQ, n.duration / PPQ])).toEqual([
      [4, 2],
      [6, 1],
    ]);
  });
  it('returns nothing when the selection already reaches the loop end', () => {
    expect(repeatToFill([note('a', 60, 0, PPQ * 16)], PPQ * 16)).toEqual([]);
    expect(repeatToFill([], PPQ * 16)).toEqual([]);
  });
});

describe('chordGhosts', () => {
  const ev = (
    root: number,
    pcs: number[],
    start: number,
    duration: number,
    bass: number | null = null,
  ) => ({
    root,
    bass,
    pitchClasses: pcs,
    start,
    duration,
  });
  it('gives one ghost per chord with its pitch classes and roots', () => {
    const g = chordGhosts(
      [ev(0, [0, 4, 7], 0, 4 * PPQ), ev(9, [9, 0, 4], 4 * PPQ, 4 * PPQ, 4)],
      LOOP,
    );
    expect(g).toHaveLength(2);
    expect([...(g[0]?.pcs ?? [])]).toEqual([0, 4, 7]);
    expect([...(g[1]?.roots ?? [])]).toEqual([9, 4]);
  });
  it('drops rests and chords past the loop, and clips the last one', () => {
    const g = chordGhosts(
      [ev(0, [], 0, PPQ), ev(0, [0, 4, 7], LOOP - PPQ, 4 * PPQ), ev(0, [0, 4, 7], LOOP, PPQ)],
      LOOP,
    );
    expect(g).toHaveLength(1);
    expect(g[0]?.duration).toBe(PPQ);
  });
});
