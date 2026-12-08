import { describe, expect, it } from 'vitest';
import { createChordTrack, createNoteTrack } from '@/model';
import { ideaTarget } from './ideaTarget';

const chords = createChordTrack({ name: 'Chords', text: 'C' });
const melody = createNoteTrack({ name: 'Melody', instrument: 'pluck' });
const bass = createNoteTrack({ name: 'Bass', instrument: 'bass' });
const lead = createNoteTrack({ name: 'Lead', instrument: 'lead' });

describe('ideaTarget', () => {
  it('uses the selected note track', () => {
    expect(ideaTarget([chords, melody, lead], lead.id)).toBe(lead);
  });
  it('with the chord track selected, takes the first non-bass note track', () => {
    expect(ideaTarget([chords, bass, melody], chords.id)).toBe(melody);
    expect(ideaTarget([chords, melody, bass], null)).toBe(melody);
  });
  it('with only bass tracks, uses the first one', () => {
    expect(ideaTarget([chords, bass], chords.id)).toBe(bass);
  });
  it('is null with no note track', () => {
    expect(ideaTarget([chords], chords.id)).toBeNull();
  });
});
