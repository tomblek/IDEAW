import { describe, expect, it } from 'vitest';
import { createChordTrack, createNoteTrack } from '@/model';
import { bassTarget } from './bassFill';

const chords = createChordTrack({ name: 'Chords', text: 'C' });
const melody = createNoteTrack({ name: 'Melody', instrument: 'pluck' });
const bass = createNoteTrack({ name: 'Bass', instrument: 'bass' });
const bass2 = createNoteTrack({ name: 'Bass 2', instrument: 'bass' });

describe('bassTarget', () => {
  it('prefers the bass track even when the melody is selected (the default selection)', () => {
    expect(bassTarget([chords, melody, bass], melody.id)).toBe(bass);
  });
  it('keeps a selected bass track', () => {
    expect(bassTarget([chords, bass, bass2], bass2.id)).toBe(bass2);
  });
  it('without a bass track, uses the selected note track, then the first', () => {
    const lead = createNoteTrack({ name: 'Lead', instrument: 'lead' });
    expect(bassTarget([chords, melody, lead], lead.id)).toBe(lead);
    expect(bassTarget([chords, melody, lead], chords.id)).toBe(melody);
  });
  it('is null with no note track', () => {
    expect(bassTarget([chords], chords.id)).toBeNull();
  });
});
