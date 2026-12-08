// UI features may not import each other, so a shortcut in `shell` can't call into `chords`.
// A feature registers a named focus target here and the shell asks for it by name.
const targets = new Map<string, () => void>();

/** Returns an unregister function (use it as the cleanup of a React effect). */
export function registerFocusTarget(name: string, focus: () => void): () => void {
  targets.set(name, focus);
  return () => {
    if (targets.get(name) === focus) targets.delete(name);
  };
}

/** True when a target with that name exists and was asked to take focus. */
export function focusTarget(name: string): boolean {
  const focus = targets.get(name);
  focus?.();
  return focus !== undefined;
}
