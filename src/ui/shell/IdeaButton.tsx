// Random idea (Phase 3): fills the chord track and the melody track with a generated progression and motif.
// The whole fill is one undo step. Shift+I, or the button.

import { useApp } from '@/store';
import { generateIdea } from '@/theory';
import { Button, useShortcut } from '@/ui/common';

export function IdeaButton() {
  const { beginGesture, endGesture, setChordText, deleteNotes, addNotes } = useApp(
    (s) => s.actions,
  );

  const fill = () => {
    const { sketch } = useApp.getState();
    const chord = sketch.tracks.find((t) => t.kind === 'chords');
    const melody = sketch.tracks.find((t) => t.kind === 'notes' && t.instrument !== 'bass');
    const idea = generateIdea(sketch.key, {
      lengthBars: sketch.lengthBars,
      beatsPerBar: sketch.beatsPerBar,
    });
    beginGesture();
    try {
      if (chord?.kind === 'chords') setChordText(chord.id, idea.chordText);
      if (melody?.kind === 'notes') {
        deleteNotes(
          melody.id,
          melody.notes.map((n) => n.id),
        );
        addNotes(melody.id, idea.notes);
      }
    } finally {
      endGesture();
    }
  };

  useShortcut('shift+i', fill);
  return (
    <Button
      variant="ghost"
      aria-label="Random idea"
      title="Random idea (Shift+I): a progression and a melody in the key"
      data-testid="random-idea"
      onClick={fill}
    >
      Idea
    </Button>
  );
}
