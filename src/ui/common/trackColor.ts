/** The colour token for a track slot (0-based index in `sketch.tracks`). Six slots, matching LIMITS.maxTracks. */
export function trackColor(index: number): string {
  return `var(--track-${(((index % 6) + 6) % 6) + 1})`;
}
