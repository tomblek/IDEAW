import { describe, expect, it } from 'vitest';
import { PPQ } from '@/model';
import { type BassStyle, generateBass, loopNotes, parseProgression, pitchName } from './index';

function bass(text: string, style: BassStyle, beatsPerBar: 3 | 4 = 4): string[] {
  const prog = parseProgression(text, { beatsPerBar });
  return generateBass(prog, style).map((n) => `${pitchName(n.pitch)}@${n.start}+${n.duration}`);
}

describe('generateBass', () => {
  it('root-whole: one root per chord event, the full event, in the E2…D#3 window', () => {
    expect(bass('C Am F G', 'root-whole')).toEqual([
      'C3@0+1920',
      'A2@1920+1920',
      'F2@3840+1920',
      'G2@5760+1920',
    ]);
  });

  it('root-whole follows holds and the slash bass', () => {
    expect(bass('C - G/B', 'root-whole')).toEqual(['C3@0+3840', 'B2@3840+1920']);
  });

  it('root-8ths: the root every 1/8, each 1/8 long', () => {
    const notes = bass('Am', 'root-8ths');
    expect(notes).toHaveLength(8);
    expect(notes.every((n, i) => n === `A2@${i * 240}+240`)).toBe(true);
  });

  it('root-fifth: root and the fifth above it alternate on every beat', () => {
    expect(bass('C', 'root-fifth')).toEqual([
      'C3@0+480',
      'G3@480+480',
      'C3@960+480',
      'G3@1440+480',
    ]);
  });

  it('root-fifth in 3/4 ends on the root-fifth-root', () => {
    expect(bass('Am', 'root-fifth', 3)).toEqual(['A2@0+480', 'E3@480+480', 'A2@960+480']);
  });

  it('a pattern is cut at the end of a short event', () => {
    // Three slots in a 4/4 bar: 640 ticks → beat 0 root, then 160 ticks of the fifth.
    expect(bass('| C G Am |', 'root-fifth').slice(0, 2)).toEqual(['C3@0+480', 'G3@480+160']);
  });

  it('rests and errors leave gaps (no notes there)', () => {
    expect(bass('C _ F', 'root-whole')).toEqual(['C3@0+1920', 'F2@3840+1920']);
  });

  it('uses velocity 95 like the chord bass', () => {
    expect(generateBass(parseProgression('C', { beatsPerBar: 4 }), 'root-whole')[0]?.velocity).toBe(
      95,
    );
  });
});

describe('loopNotes', () => {
  it('repeats a progression to fill the loop and cuts at its end', () => {
    const once = generateBass(parseProgression('C Am', { beatsPerBar: 4 }), 'root-whole');
    const filled = loopNotes(once, 2 * 4 * PPQ, 3 * 4 * PPQ);
    expect(filled.map((n) => [n.pitch, n.start, n.duration])).toEqual([
      [48, 0, 1920],
      [45, 1920, 1920],
      [48, 3840, 1920],
    ]);
  });
});
