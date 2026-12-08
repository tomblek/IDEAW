// JSON export and import of sketches (a file the user keeps, or moves to another browser).
import { migrate, type Sketch } from '@/model';

export interface SketchFile {
  format: 'ideaw-sketches';
  version: 1;
  sketches: Sketch[];
}

export function serializeSketches(sketches: Sketch[]): string {
  const file: SketchFile = { format: 'ideaw-sketches', version: 1, sketches };
  return JSON.stringify(file, null, 2);
}

/** Accepts a bundle (from `serializeSketches`) or a single bare sketch. Throws a readable Error on bad input. */
export function parseSketches(text: string): Sketch[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const list =
    typeof data === 'object' && data !== null && 'sketches' in data
      ? (data as { sketches: unknown }).sketches
      : [data];
  if (!Array.isArray(list) || list.length === 0) throw new Error('No sketches found in that file.');
  return list.map((raw, i) => {
    try {
      return migrate(raw);
    } catch (e) {
      throw new Error(`Sketch ${i + 1}: ${e instanceof Error ? e.message : 'unreadable'}`);
    }
  });
}

/** A filesystem-safe file name for a sketch (no extension). */
export function fileSafeName(name: string): string {
  const cleaned = name
    .replace(/[^\p{L}\p{N} _.-]+/gu, '')
    .trim()
    .replace(/\s+/g, '-');
  return cleaned || 'sketch';
}
