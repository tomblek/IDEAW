import { describe, expect, it } from 'vitest';
import { encodeWav, type PcmSource, WAV_HEADER_BYTES, wavFileName } from './wav';

function source(left: number[], right: number[], sampleRate = 44100): PcmSource {
  return {
    sampleRate,
    numberOfChannels: 2,
    length: left.length,
    getChannelData: (c) => Float32Array.from(c === 0 ? left : right),
  };
}
const ascii = (v: DataView, at: number) =>
  String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(at + i)));

describe('encodeWav', () => {
  const bytes = encodeWav(source([0, 1, -1, 0.5], [0, -1, 1, 2]));
  const v = new DataView(bytes.buffer);

  it('writes a canonical 16-bit/44.1 kHz stereo header', () => {
    expect([ascii(v, 0), ascii(v, 8), ascii(v, 12), ascii(v, 36)]).toEqual([
      'RIFF',
      'WAVE',
      'fmt ',
      'data',
    ]);
    expect(v.getUint16(20, true)).toBe(1);
    expect(v.getUint16(22, true)).toBe(2);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint32(28, true)).toBe(44100 * 4);
    expect(v.getUint16(32, true)).toBe(4);
    expect(v.getUint16(34, true)).toBe(16);
  });

  it('has the right length: 44 header bytes + 4 bytes per frame', () => {
    expect(bytes.byteLength).toBe(WAV_HEADER_BYTES + 4 * 4);
    expect(v.getUint32(4, true)).toBe(bytes.byteLength - 8);
    expect(v.getUint32(40, true)).toBe(16);
  });

  it('interleaves channels and clips out-of-range samples', () => {
    const s = (i: number) => v.getInt16(WAV_HEADER_BYTES + i * 2, true);
    expect([s(0), s(1)]).toEqual([0, 0]);
    expect([s(2), s(3)]).toEqual([32767, -32768]);
    expect([s(4), s(5)]).toEqual([-32768, 32767]);
    expect(s(7)).toBe(32767); // 2.0 clipped
  });

  it('names files with the loop count', () => {
    expect(wavFileName('Idea', 1)).toBe('Idea.wav');
    expect(wavFileName('Idea', 4)).toBe('Idea x4.wav');
  });
});
