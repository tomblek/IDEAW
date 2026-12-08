// MIDI export (D-0xx pending): one MIDI track per sketch track, chord tracks baked with
// renderChordTrack. PPQ is 480 in both worlds, so ticks go through unchanged (ARCHITECTURE §5).
import { Midi } from '@tonejs/midi';
import { type InstrumentId, loopTicks, type Sketch } from '@/model';
import { renderChordTrack } from '@/theory';

/** General MIDI program hints (0-based), so a DAW picks a similar sound by default. */
export const GM_PROGRAM: Record<InstrumentId, number> = {
  keys: 4, // Electric Piano 1
  pad: 89, // Pad 2 (warm)
  pluck: 24, // Acoustic Guitar (nylon)
  lead: 80, // Lead 1 (square)
  bass: 38, // Synth Bass 1
};

/** Characters that break file names on common systems. */
export function safeFileName(name: string, fallback = 'sketch'): string {
  const cleaned = Array.from(name, (c) => (c < ' ' || '\\/:*?"<>|'.includes(c) ? '-' : c))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  return cleaned || fallback;
}

export const midiFileName = (sketch: Pick<Sketch, 'name'>): string =>
  `${safeFileName(sketch.name)}.mid`;

export function sketchToMidi(sketch: Sketch): Midi {
  const midi = new Midi();
  midi.header.setTempo(sketch.bpm);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [sketch.beatsPerBar, 4] });
  midi.header.name = sketch.name;
  const end = loopTicks(sketch);

  sketch.tracks.forEach((track, i) => {
    const out = midi.addTrack();
    out.name = track.name;
    out.channel = i % 16;
    out.instrument.number = GM_PROGRAM[track.instrument];
    const notes = track.kind === 'chords' ? renderChordTrack(track, sketch) : track.notes;
    for (const n of [...notes].sort((a, b) => a.start - b.start || a.pitch - b.pitch)) {
      if (n.start < 0 || n.start >= end) continue; // past the loop: not part of the sketch's sound
      out.addNote({
        midi: n.pitch,
        ticks: n.start,
        durationTicks: Math.min(n.duration, end - n.start), // cut at the loop end (§5)
        velocity: Math.min(127, Math.max(1, n.velocity)) / 127,
      });
    }
  });
  return midi;
}

export function exportMidi(sketch: Sketch): Blob {
  const bytes = sketchToMidi(sketch).toArray();
  return new Blob([bytes as BlobPart], { type: 'audio/midi' });
}
