// One keydown listener for the whole app (docs/PRODUCT.md § Keyboard shortcuts). Features register their own
// shortcuts here, through `ui/common`, so no feature imports another (D-020).
//
// Combo syntax: modifiers first, any order, joined with "+": `mod` (Ctrl, or ⌘ on a Mac), `shift`, `alt`; then one key:
// a letter, a digit, `space`, `esc`, `delete`, `backspace`, `enter`, `up`, `down`, `left`, `right`. e.g. "mod+shift+z", "alt+1".
// Keys are matched on the physical key (`KeyboardEvent.code`), so Alt+1 works on a Mac too.

export interface Shortcut {
  /** e.g. "space", "mod+z", "alt+1". */
  combo: string;
  run(e: KeyboardEvent): void;
  /** Still fire while a text input has focus. Only Esc does this by default. */
  inInput?: boolean;
  /** Fire on key auto-repeat too (arrows, nudges). Off by default so Space never toggles twice. */
  repeat?: boolean;
}

const KEY_NAMES: Record<string, string> = {
  Space: 'space',
  Escape: 'esc',
  Delete: 'delete',
  Backspace: 'backspace',
  Enter: 'enter',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Canonical form of a combo, so "shift+mod+z" and "mod+shift+z" are the same. */
export function normalizeCombo(combo: string): string {
  const parts = combo.toLowerCase().split('+');
  const key = parts.filter((p) => !['mod', 'shift', 'alt'].includes(p)).join('+');
  const mods = ['mod', 'shift', 'alt'].filter((m) => parts.includes(m));
  return [...mods, key].join('+');
}

/** The combo a keyboard event stands for, or null for a bare modifier or an unmapped key. */
export function comboOf(
  e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>,
): string | null {
  let key = KEY_NAMES[e.code];
  if (!key) {
    const m = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(e.code);
    key = (m?.[1] ?? m?.[2])?.toLowerCase() ?? '';
  }
  if (!key) return null;
  const mods = [
    e.ctrlKey || e.metaKey ? 'mod' : '',
    e.shiftKey ? 'shift' : '',
    e.altKey ? 'alt' : '',
  ];
  return [...mods.filter(Boolean), key].join('+');
}

export function isTextInput(el: EventTarget | null): boolean {
  return (
    el instanceof HTMLElement &&
    (el.isContentEditable ||
      el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' ||
      (el.tagName === 'INPUT' &&
        !['checkbox', 'radio', 'button', 'range'].includes((el as HTMLInputElement).type)))
  );
}

const registry = new Map<string, Shortcut[]>();

/** Returns an unregister function (use it as the cleanup of a React effect). The newest registration wins. */
export function registerShortcut(shortcut: Shortcut): () => void {
  const combo = normalizeCombo(shortcut.combo);
  registry.set(combo, [...(registry.get(combo) ?? []), shortcut]);
  return () => {
    const rest = (registry.get(combo) ?? []).filter((s) => s !== shortcut);
    if (rest.length > 0) registry.set(combo, rest);
    else registry.delete(combo);
  };
}

/** Esc leaves a text input; every other key is ignored while one has focus (unless `inInput`). */
export function handleKeyDown(e: KeyboardEvent): boolean {
  // A handler that already handled the key (e.g. Del in the piano roll) calls preventDefault: don't handle it twice.
  if (e.isComposing || e.defaultPrevented) return false;
  const combo = comboOf(e);
  if (!combo) return false;
  const inText = isTextInput(e.target);
  const shortcut = registry.get(combo)?.at(-1);
  if (inText && combo === 'esc' && !shortcut?.inInput) {
    (e.target as HTMLElement).blur();
    return true;
  }
  if (!shortcut || (inText && !shortcut.inInput) || (e.repeat && !shortcut.repeat)) return false;
  e.preventDefault();
  shortcut.run(e);
  return true;
}

/** Install the one listener; returns its cleanup. The shell calls this once. */
export function installShortcutListener(target: Window = window): () => void {
  const onKeyDown = (e: KeyboardEvent) => void handleKeyDown(e);
  // A focused <button> also "clicks" on Space keyup; swallow it when Space is a shortcut.
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'Space' && registry.has('space') && !isTextInput(e.target)) e.preventDefault();
  };
  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  return () => {
    target.removeEventListener('keydown', onKeyDown);
    target.removeEventListener('keyup', onKeyUp);
  };
}
