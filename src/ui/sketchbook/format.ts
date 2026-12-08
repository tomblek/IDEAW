/** "just now", "3 min ago", "2 h ago", "yesterday", "5 days ago", then a date. */
export function timeAgo(then: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 45) return 'just now';
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  return new Date(then).toISOString().slice(0, 10);
}

/** "Sketch", then "Sketch 2", "Sketch 3": a name not already in `taken`. Used for variations. */
export function variationName(name: string, taken: string[]): string {
  const base = name.replace(/ \d+$/, '');
  const used = new Set(taken);
  for (let n = 2; ; n++) {
    const candidate = `${base} ${n}`;
    if (!used.has(candidate)) return candidate;
  }
}

/** `name`, or `name (2)`, `name (3)`… when it is already in `taken`. Used for new sketches made within the same minute. */
export function distinctName(name: string, taken: string[]): string {
  const used = new Set(taken);
  if (!used.has(name)) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name} (${n})`;
    if (!used.has(candidate)) return candidate;
  }
}

/** Quick-switcher list: newest first (by last edit), then only the names that contain `query` (case-insensitive). */
export function filterSketches<T extends { name: string; updatedAt: number }>(
  metas: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  return metas
    .filter((m) => m.name.toLowerCase().includes(q))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
