import { describe, expect, it } from 'vitest';
import type { Key } from '@/model';
import { diatonicTriads, parseProgression, suggestNext } from './index';

const C: Key = { tonic: 0, mode: 'major' };
const Am: Key = { tonic: 9, mode: 'minor' };
const next = (text: string, key: Key) => {
  const last = parseProgression(text, { beatsPerBar: 4 }).events.at(-1) ?? null;
  return suggestNext(last, key);
};

describe('diatonicTriads', () => {
  it('C major', () => expect(diatonicTriads(C)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']));
  it('A minor', () =>
    expect(diatonicTriads(Am)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']));
});

describe('suggestNext: three common next chords in the key', () => {
  it('at the start: I, vi, IV', () => expect(next('', C)).toEqual(['C', 'Am', 'F']));
  it('after I: IV, V, vi', () => expect(next('C', C)).toEqual(['F', 'G', 'Am']));
  it('after V: I, vi, IV', () => expect(next('C G', C)).toEqual(['C', 'Am', 'F']));
  it('after vi: IV, ii, V', () => expect(next('C Am', C)).toEqual(['F', 'Dm', 'G']));
  it('after IV: V, I, ii', () => expect(next('F', C)).toEqual(['G', 'C', 'Dm']));
  it('looks at the root only, so Dm7 counts as ii', () =>
    expect(next('Dm7', C)).toEqual(['G', 'F', 'C']));
  it('minor: after i: VI, VII, iv', () => expect(next('Am', Am)).toEqual(['F', 'G', 'Dm']));
  it('minor: after v: i, VI, iv', () => expect(next('Em', Am)).toEqual(['Am', 'F', 'Dm']));
  it('a chord outside the key falls back to the start list', () =>
    expect(next('Eb', C)).toEqual(['C', 'Am', 'F']));
  it('transposes: in G major after I', () =>
    expect(
      suggestNext(parseProgression('G', { beatsPerBar: 4 }).events[0] ?? null, {
        tonic: 7,
        mode: 'major',
      }),
    ).toEqual(['C', 'D', 'Em']));
});
