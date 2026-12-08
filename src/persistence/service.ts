// What the sketchbook panel gets from the composition root (it may not import persistence itself, D-020).
import type { Autosave } from './autosave';
import { sketchbook } from './sketchbook';
import { fileSafeName, parseSketches, serializeSketches } from './transfer';

export function createSketchbookService(autosave: Pick<Autosave, 'flush'>) {
  return {
    ...sketchbook,
    /** Write the open sketch now, so a list or a switch sees its latest edit. */
    flush: () => autosave.flush(),
    serialize: serializeSketches,
    parse: parseSketches,
    fileName: fileSafeName,
  };
}

export type SketchbookService = ReturnType<typeof createSketchbookService>;
