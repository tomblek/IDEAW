// Web MIDI bytes → note events. Pure, so it is tested without a browser.
import type { Midi } from '@/model';

export interface MidiNoteMessage {
  kind: 'on' | 'off';
  pitch: Midi;
  /** 1–127 (a note-off reports 0). */
  velocity: number;
}

/** Note-on with velocity 0 is a note-off (running status). Everything else (CC, clock, …) is ignored. */
export function parseMidiMessage(
  data: ArrayLike<number> | null | undefined,
): MidiNoteMessage | null {
  if (!data || data.length < 3) return null;
  const status = (data[0] ?? 0) & 0xf0;
  const pitch = (data[1] ?? 0) & 0x7f;
  const velocity = (data[2] ?? 0) & 0x7f;
  if (status === 0x90 && velocity > 0) return { kind: 'on', pitch, velocity };
  if (status === 0x80 || status === 0x90) return { kind: 'off', pitch, velocity: 0 };
  return null;
}
