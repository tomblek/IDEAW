import { describe, expect, it } from 'vitest';
import type { Voicing } from '@/model';
import { parseProgression, pitchName, voiceProgression } from './index';

const BLOCK: Voicing = { octave: 4, bass: true, pattern: 'block' };

/** One line per chord: bass first (if any), then the upper voices, as note names. */
function voice(text: string, voicing: Voicing = BLOCK, beatsPerBar: 3 | 4 = 4): string[] {
  const { events } = parseProgression(text, { beatsPerBar });
  const notes = voiceProgression(events, voicing);
  const byStart = new Map<number, string[]>();
  for (const n of notes)
    byStart.set(n.start, [...(byStart.get(n.start) ?? []), pitchName(n.pitch)]);
  return [...byStart.values()].map((v) => v.join(' '));
}

describe('voicing fixtures (spec §7 worked example)', () => {
  it('C Am F G, octave 4, bass on', () => {
    expect(voice('C Am F G')).toEqual(['C3 C4 E4 G4', 'A2 C4 E4 A4', 'F2 C4 F4 A4', 'G2 B3 D4 G4']);
  });
  it('plays the full event duration with velocities 95 (bass) and 85 (upper)', () => {
    const { events } = parseProgression('C - -', { beatsPerBar: 4 });
    const notes = voiceProgression(events, BLOCK);
    expect(notes.map((n) => [n.velocity, n.start, n.duration])).toEqual([
      [95, 0, 3 * 4 * 480],
      [85, 0, 3 * 4 * 480],
      [85, 0, 3 * 4 * 480],
      [85, 0, 3 * 4 * 480],
    ]);
  });
});

describe('extended fixtures', () => {
  it('7th chords: Dm7 G7 Cmaj7 move by the smallest steps', () => {
    expect(voice('Dm7 G7 Cmaj7')).toEqual(['D3 C4 D4 F4 A4', 'G2 B3 D4 F4 G4', 'C3 B3 C4 E4 G4']);
  });
  it('a slash bass leaves the upper voices and takes the bass', () => {
    expect(voice('C/E')).toEqual(['E2 C4 G4']);
  });
  it('a slash bass outside the chord is only a bass note', () => {
    expect(voice('C/D')).toEqual(['D3 C4 E4 G4']);
  });
  it('with the bass off, a slash bass stays in the chord so it still sounds', () => {
    expect(voice('C/E', { ...BLOCK, bass: false })).toEqual(['C4 E4 G4']);
  });
  it('a 9th chord drops the 5th', () => {
    expect(voice('C9')).toEqual(['C3 C4 D4 E4 A#4']);
  });
  it('a 13th chord drops the 5th, then the root (the bass has it)', () => {
    expect(voice('C13')).toEqual(['C3 A#3 D4 E4 A4']);
  });
  it('with the bass off the root stays, so a 13th chord keeps 5 voices', () => {
    const [chord] = voice('C13', { ...BLOCK, bass: false });
    expect(chord?.split(' ')).toHaveLength(5);
  });
  it('a triad followed by a 7th chord matches voices by the closest subset', () => {
    expect(voice('C G7')).toEqual(['C3 C4 E4 G4', 'G2 B3 D4 F4 G4']);
  });
});

describe('octave control', () => {
  it('moves the whole voicing, not only the first chord', () => {
    const low = voice('C Am F G', { ...BLOCK, octave: 3 });
    expect(low).toEqual(['C3 C3 E3 G3', 'A2 C3 E3 A3', 'F2 C3 F3 A3', 'G2 B2 D3 G3']);
  });
  it('is deterministic', () => {
    expect(voice('Dm7 G7 Cmaj7 A7')).toEqual(voice('Dm7 G7 Cmaj7 A7'));
  });
});
