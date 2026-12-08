// 16-bit PCM WAV encoder (stream F). Pure: AudioBuffer-like in, bytes out, so it runs in Node tests.

/** The slice of AudioBuffer the encoder needs. */
export interface PcmSource {
  sampleRate: number;
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

export const WAV_HEADER_BYTES = 44;

export function encodeWav(buffer: PcmSource): Uint8Array<ArrayBuffer> {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const dataBytes = frames * channels * 2;
  const out = new ArrayBuffer(WAV_HEADER_BYTES + dataBytes);
  const view = new DataView(out);
  const text = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true); // byte rate
  view.setUint16(32, channels * 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  text(36, 'data');
  view.setUint32(40, dataBytes, true);

  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let at = WAV_HEADER_BYTES;
  for (let i = 0; i < frames; i++) {
    for (const ch of data) {
      const s = Math.max(-1, Math.min(1, ch[i] ?? 0));
      view.setInt16(at, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
      at += 2;
    }
  }
  return new Uint8Array(out);
}

export const wavFileName = (base: string, loops: number): string =>
  `${base}${loops > 1 ? ` x${loops}` : ''}.wav`;
