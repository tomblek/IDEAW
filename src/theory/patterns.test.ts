import { describe, expect, it } from 'vitest';
import type { Voicing } from '@/model';
import { parseProgression, pitchName, voiceProgression } from './index';

const voicing = (pattern: Voicing['pattern'], bass = true): Voicing => ({
  octave: 4,
  bass,
  pattern,
});
/** `name@start+duration` per note, in the order voiceProgression emits them. */
function play(text: string, v: Voicing, beatsPerBar: 3 | 4 = 4): string[] {
  const { events } = parseProgression(text, { beatsPerBar });
  return voiceProgression(events, v).map((n) => `${pitchName(n.pitch)}@${n.start}+${n.duration}`);
}

describe('chord rhythm patterns (spec §6.6)', () => {
  it('arp-up: the bass holds the bar, the upper voices climb in 1/8 notes and cycle', () => {
    expect(play('C', voicing('arp-up'))).toEqual([
      'C3@0+1920',
      ...['C4', 'E4', 'G4', 'C4', 'E4', 'G4', 'C4', 'E4'].map((n, i) => `${n}@${i * 240}+240`),
    ]);
  });

  it('pulse-8: the whole upper chord is re-struck every 1/8, each 1/8 long', () => {
    const notes = play('C', voicing('pulse-8'));
    expect(notes[0]).toBe('C3@0+1920');
    expect(notes).toHaveLength(1 + 8 * 3);
    expect(notes.slice(1, 7)).toEqual([
      'C4@0+240',
      'E4@0+240',
      'G4@0+240',
      'C4@240+240',
      'E4@240+240',
      'G4@240+240',
    ]);
    expect(notes.at(-1)).toBe('G4@1680+240');
  });

  it('a pattern follows chord changes with the same voice leading as block', () => {
    // Am after C: A2 bass, upper voices C4 E4 A4 (spec §7 worked example).
    expect(play('C Am', voicing('arp-up')).slice(9, 13)).toEqual([
      'A2@1920+1920',
      'C4@1920+240',
      'E4@2160+240',
      'A4@2400+240',
    ]);
  });

  it('the last 1/8 is cut at the end of the event', () => {
    // Three slots in one 4/4 bar: 640 ticks each → 240, 240, 160.
    expect(play('| C G Am |', voicing('arp-up', false)).slice(0, 3)).toEqual([
      'C4@0+240',
      'E4@240+240',
      'G4@480+160',
    ]);
  });

  it('a held chord keeps arpeggiating across bars', () => {
    const notes = play('C - -', voicing('arp-up', false));
    expect(notes).toHaveLength(3 * 8);
    expect(notes.at(-1)).toBe('G4@5520+240'); // 24th eighth: index 23 % 3 = 2 → G4
  });

  it('with the bass off no bass note is added', () => {
    expect(play('C', voicing('pulse-8', false)).every((n) => !n.startsWith('C3'))).toBe(true);
  });

  it('block is unchanged', () => {
    expect(play('C', voicing('block'))).toEqual([
      'C3@0+1920',
      'C4@0+1920',
      'E4@0+1920',
      'G4@0+1920',
    ]);
  });
});
