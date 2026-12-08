// The click's on/off state, outside React so the input controller (count-in) can read it too (stream J).
// Remembered in localStorage; the app wires `getMetronome` into `createInput`.
import { useSyncExternalStore } from 'react';

const KEY = 'ideaw.metronome';

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let on = read();
const listeners = new Set<() => void>();

export const getMetronome = (): boolean => on;

export function setMetronome(next: boolean): void {
  if (next === on) return;
  on = next;
  try {
    localStorage.setItem(KEY, next ? '1' : '0');
  } catch {
    // private mode etc.: the state just isn't remembered
  }
  for (const l of listeners) l();
}

export function useMetronome(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getMetronome,
    getMetronome,
  );
}
