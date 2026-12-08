// The panel talks to storage through this interface; the composition root provides it (persistence is not importable
// from ui/*, D-020). `SketchbookService` in persistence satisfies it structurally.
import { createContext, useContext } from 'react';
import type { Id, Key, Sketch } from '@/model';

export interface SketchMetaView {
  id: Id;
  name: string;
  updatedAt: number;
  bpm: number;
  key: Key;
}

export interface SketchbookServiceLike {
  list(): Promise<SketchMetaView[]>;
  load(id: Id): Promise<Sketch | null>;
  save(sketch: Sketch): Promise<void>;
  remove(id: Id): Promise<void>;
  setLastOpened(id: Id): Promise<void>;
  flush(): Promise<void>;
  serialize(sketches: Sketch[]): string;
  parse(text: string): Sketch[];
  fileName(name: string): string;
}

const Context = createContext<SketchbookServiceLike | null>(null);

export const SketchbookProvider = Context.Provider;
export const useSketchbookService = () => useContext(Context);
