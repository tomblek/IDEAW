// Public entry point of the persistence module (docs/ARCHITECTURE.md §4.5).
export { type Autosave, createAutosave, type SketchStore, startAutosave } from './autosave';
export { bootSketchbook, loadInitialSketch } from './boot';
export { createSketchbookService, type SketchbookService } from './service';
export { type SketchbookApi, type SketchMeta, sketchbook } from './sketchbook';
export { fileSafeName, parseSketches, type SketchFile, serializeSketches } from './transfer';
