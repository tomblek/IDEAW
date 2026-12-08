# Stream J: Quick capture
Branch: ws/j-quick · Started: 2026-12-08 · Status: merged (2026-12-08; decisions folded into D-049..D-056)

Full scope, ownership and the cross-stream rule: docs/PLAN.md § Phase 3. Tick the boxes below as you go.

## Checklist
- [x] Tap tempo: `Tap` button + <kbd>T</kbd>; pure `tapTempo`; one undo step per tap session
- [x] Quick switcher: <kbd>Ctrl/⌘ K</kbd> overlay in `ui/sketchbook`
- [x] Metronome state in `ui/common` (remembered); `input` takes `getMetronome` instead of `metronomeAfterCountIn`
- [x] Shortcut registry ignores `defaultPrevented` events
- [x] New sketches get distinct names (suffix)
- [x] Export menu: the "WAV file" label no longer wraps
- [x] Tests: `tapTempo`, switcher filter/order, input `getMetronome`, e2e `j-quick.spec.ts`

## Log
- 2026-12-08: created by the hub.
- 2026-12-08: all checklist items built. `tapTempo` table test first; tap = one gesture per session (closes after the 2 s pause or on unmount). Switcher lives in `ui/sketchbook` (`QuickSwitcher`), opened from the panel with `mod+k` (`inInput`). `pnpm check` green; e2e `j-quick.spec.ts` green, with one test `fixme` until the hub wires `getMetronome` (verified locally with a temporary patch of `main.tsx`, not committed).

## Proposed decisions (the hub numbers them at merge)
- Tap tempo ends a session after the 2 s pause; the undo gesture stays open until then, so any other edit made within those 2 s joins the same undo step. Accepted: it matches how a drag works.
- The metronome state is remembered in `localStorage` under `ideaw.metronome`; the Click button and <kbd>K</kbd> go through the same store as the input's count-in.

## Contract change requests
- none

## Handoff / known issues
- What you expose for the hub to wire in `src/app/**`: from `@/ui/common`: `getMetronome(): boolean`, `setMetronome(on)`, `useMetronome()`. **Wire** `createInput({ store, engine, getMetronome, getGrid })` in `main.tsx` (`import { getMetronome } from '@/ui/common'`). `createInput` no longer has `metronomeAfterCountIn` (nothing in the app used it). Then change `test.fixme('Click stays on through a count-in'` to `test(` in `tests/e2e/j-quick.spec.ts`; it passed with that one-line wiring.
- New shortcuts for PRODUCT.md: <kbd>T</kbd> tap tempo (Tap button next to BPM), <kbd>Ctrl/⌘ K</kbd> quick switcher (works inside text fields). The shortcut registry now skips events with `defaultPrevented`.
- New sketches in the same minute get `(2)`, `(3)`… suffixes. Export menu is 340 px wide with `nowrap` items.
- Listening checks owed: count-in with Click on (the click should continue after the bar, not stop) and off; tapping the beat while the loop plays (tempo follows without a glitch).
