// Phase 3 flows: random idea (one undo step), tap tempo, quick switcher.
import { expect, type Page, test } from '@playwright/test';

interface Doc {
  bpm: number;
  lengthBars: number;
  tracks: Array<{ kind: string; instrument: string; text?: string; notes?: unknown[] }>;
}
const sketch = (page: Page) =>
  page.evaluate(() => window.__ideaw?.store.getState().sketch as unknown as Doc);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
});

test('Idea fills the chord and melody tracks as one undo step', async ({ page }) => {
  await page.getByTestId('random-idea').click();
  const s = await sketch(page);
  const chords = s.tracks.find((t) => t.kind === 'chords');
  expect(chords?.text).toMatch(/^\| [^|]+( \| [^|]+)* \|$/);
  const melody = s.tracks.find((t) => t.kind === 'notes' && t.instrument !== 'bass');
  expect(melody?.notes).toHaveLength(s.lengthBars * 2);

  await page.getByTestId('undo').click();
  const after = await sketch(page);
  expect(after.tracks.find((t) => t.kind === 'chords')?.text).toBe('C Am F G');
  expect(
    after.tracks.find((t) => t.kind === 'notes' && t.instrument !== 'bass')?.notes,
  ).toHaveLength(0);
});

test('T taps the tempo in time', async ({ page }) => {
  await page.keyboard.press('t');
  await page.waitForTimeout(500);
  await page.keyboard.press('t');
  await page.waitForTimeout(500);
  await page.keyboard.press('t');
  const bpm = (await sketch(page)).bpm;
  expect(bpm).toBeGreaterThanOrEqual(110);
  expect(bpm).toBeLessThanOrEqual(130);
});

test('Ctrl/⌘ K opens the switcher and Escape closes it', async ({ page }) => {
  await page.keyboard.press('Control+k');
  await expect(page.getByTestId('quick-switcher')).toBeVisible();
  await expect(page.getByTestId('switcher-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('quick-switcher')).toHaveCount(0);
});
