// The composition root: the only place the UI features are wired together (docs/ARCHITECTURE.md §3).
import { ChordLane } from '@/ui/chords';
import { PianoRoll } from '@/ui/pianoroll';
import { AppLayout, RecordButton, type RecordSource, TransportBar } from '@/ui/shell';
import { QuickSwitcher, SketchbookPanel } from '@/ui/sketchbook';
import { TrackList } from '@/ui/tracks';

export function App({ record }: { record: RecordSource }) {
  return (
    <>
      <AppLayout
        transport={
          <TransportBar>
            <RecordButton source={record} />
          </TransportBar>
        }
        tracks={<TrackList />}
        sketchbook={<SketchbookPanel />}
        chordLane={<ChordLane />}
        pianoRoll={<PianoRoll />}
      />
      <QuickSwitcher />
    </>
  );
}
