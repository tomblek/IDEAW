# Recent decisions
Newest first. Keep the latest 10. The full reasoning, and anything older, is in docs/DECISION-LOG.md.

- **D-050 (2026-12-09): the git page is live; `main` was fast-forwarded to the git-page commit.** Pages source and the `github-pages` environment had to allow `main`; `amazing-feynman` (J/K/L) stays unmerged and needs reconciling.
- **D-049 (2026-12-08): Phase 3 scope:** five backlog items built (tap tempo, random idea, quick switcher, share link, git page); drums, A/B and swing wait for a yes.
- **D-048 (2026-12-08): share link = the whole sketch in the URL hash;** opening it adds a copy.
- **D-047 (2026-12-08): the git page is GitHub Pages from `main`,** and the app is an installable offline shell (network-first cache).
- **D-046 (2026-12-08): opening a sketch clears the undo history** (history is per session, not per sketch).
- **D-045 (2026-12-08): delete is immediate and undoable for 7 s from memory;** closing the tab inside the 7 s makes it final.
- **D-044 (2026-12-08): an imported sketch with an existing id gets a new id;** import never overwrites.
- **D-043 (2026-12-08): startup is async** (`main.tsx` awaits `bootSketchbook`, renders with `flushSync`); e2e waits for `app-layout`.
- **D-042 (2026-12-08): closing the tab also writes a synchronous `localStorage` copy** that the next boot prefers if newer.
- **D-041 (2026-12-08): draw mode steps by the note length and commits once on pointerup** (one undo step).
