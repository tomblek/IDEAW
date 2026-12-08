import { useApp } from '@/store';
import { focusTarget, useShortcut } from '@/ui/common';

/** Shortcuts that belong to the shell itself: undo/redo and "C" for the chord text (D-020: by name, not by import). */
export function ShellShortcuts() {
  const undo = useApp((s) => s.actions.undo);
  const redo = useApp((s) => s.actions.redo);
  useShortcut('mod+z', undo, { repeat: true });
  useShortcut('mod+shift+z', redo, { repeat: true });
  useShortcut('mod+y', redo, { repeat: true });
  useShortcut('c', () => focusTarget('chords'));
  return null;
}
