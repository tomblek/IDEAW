// The composition root: the only place the UI features are wired together (docs/ARCHITECTURE.md §3).
import { ChordLane } from '@/ui/chords';
import { PianoRoll } from '@/ui/pianoroll';
import { AppLayout, TransportBar } from '@/ui/shell';
import { SketchbookPanel } from '@/ui/sketchbook';
import { TrackList } from '@/ui/tracks';

export function App() {
  return (
    <AppLayout
      transport={<TransportBar />}
      tracks={<TrackList />}
      sketchbook={<SketchbookPanel />}
      chordLane={<ChordLane />}
      pianoRoll={<PianoRoll />}
    />
  );
}
