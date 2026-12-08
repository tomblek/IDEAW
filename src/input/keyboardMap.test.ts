import { describe, expect, it } from 'vitest';
import { clampOctave, pitchForKey } from './keyboardMap';
import { parseMidiMessage } from './midiMessage';

describe('pitchForKey', () => {
  it('maps the home row to a C major octave starting at C4 = 60', () => {
    const white = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'];
    expect(white.map((k) => pitchForKey(k, 4))).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
  });
  it('maps W E T Y U to the black keys', () => {
    expect(['KeyW', 'KeyE', 'KeyT', 'KeyY', 'KeyU'].map((k) => pitchForKey(k, 4))).toEqual([
      61, 63, 66, 68, 70,
    ]);
  });
  it('shifts by octave and rejects keys off the piano and pitches off the keyboard', () => {
    expect(pitchForKey('KeyA', 3)).toBe(48);
    expect(pitchForKey('KeyQ', 4)).toBeNull();
    expect(pitchForKey('KeyA', 0)).toBeNull(); // C0 = 12 is below A0 (21)
  });
  it('clamps the octave', () => {
    expect([clampOctave(-3), clampOctave(99)]).toEqual([0, 7]);
  });
});

describe('parseMidiMessage', () => {
  it('reads note on and note off on any channel', () => {
    expect(parseMidiMessage([0x90, 60, 99])).toEqual({ kind: 'on', pitch: 60, velocity: 99 });
    expect(parseMidiMessage([0x93, 61, 10])).toEqual({ kind: 'on', pitch: 61, velocity: 10 });
    expect(parseMidiMessage([0x80, 60, 64])).toEqual({ kind: 'off', pitch: 60, velocity: 0 });
  });
  it('treats note on with velocity 0 as note off', () => {
    expect(parseMidiMessage([0x90, 60, 0])).toEqual({ kind: 'off', pitch: 60, velocity: 0 });
  });
  it('ignores everything else', () => {
    expect(parseMidiMessage([0xb0, 64, 127])).toBeNull(); // CC
    expect(parseMidiMessage([0xf8])).toBeNull(); // clock
    expect(parseMidiMessage(null)).toBeNull();
  });
});
