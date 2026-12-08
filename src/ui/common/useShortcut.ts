import { useEffect, useRef } from 'react';
import { registerShortcut, type Shortcut } from './shortcuts';

/** Register a shortcut for as long as the component is mounted. `run` may change every render. */
export function useShortcut(
  combo: string,
  run: (e: KeyboardEvent) => void,
  options: Pick<Shortcut, 'inInput' | 'repeat'> = {},
): void {
  const latest = useRef(run);
  latest.current = run;
  const { inInput, repeat } = options;
  useEffect(
    () => registerShortcut({ combo, run: (e) => latest.current(e), inInput, repeat }),
    [combo, inInput, repeat],
  );
}
