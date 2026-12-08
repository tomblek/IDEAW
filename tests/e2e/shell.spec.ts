import { expect, type Page, test } from '@playwright/test';

const sketch = (page: Page) =>
  page.evaluate(() => window.__ideaw?.store.getState().sketch as unknown as Record<string, any>);
const calls = (page: Page) =>
  page.evaluate(() => window.__ideaw?.engine.calls.map(([n, a]) => [n, a]) ?? []);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
});

test('F1: Space plays the default C Am F G loop well inside 10 s of load', async ({ page }) => {
  const t0 = Date.now();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('play-button')).toHaveAttribute('data-state', 'playing');
  expect(Date.now() - t0).toBeLessThan(10_000);
  expect((await sketch(page)).tracks[0].text).toBe('C Am F G');
});

test('transport controls change the sketch the engine receives', async ({ page }) => {
  await page.getByTestId('bpm').fill('120');
  await page.getByTestId('bpm').press('Enter');
  await page.getByTestId('meter').selectOption('3');
  await page.getByTestId('length').selectOption('8');
  await page.getByTestId('key-tonic').selectOption('2');
  await page.getByTestId('key-mode').selectOption('minor');
  const s = await sketch(page);
  expect([s.bpm, s.beatsPerBar, s.lengthBars, s.key]).toEqual([
    120,
    3,
    8,
    { tonic: 2, mode: 'minor' },
  ]);
  const last = (await calls(page)).filter(([n]) => n === 'setSketch').at(-1) as [string, any[]];
  expect(last[1][0].bpm).toBe(120);
});

test('BPM drag is one undo step', async ({ page }) => {
  const box = (await page.getByTestId('bpm').boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, box.y - 40, { steps: 8 });
  await page.mouse.up();
  expect((await sketch(page)).bpm).toBeGreaterThan(100);
  await page.keyboard.press('Control+z');
  expect((await sketch(page)).bpm).toBe(100);
});

test('metronome toggles from the button and K', async ({ page }) => {
  await page.getByTestId('metronome').click();
  await page.keyboard.press('k');
  const m = (await calls(page))
    .filter(([n]) => n === 'setMetronome')
    .map(([, a]) => (a as boolean[])[0]);
  expect(m.slice(-2)).toEqual([true, false]);
});

test('sketch name renames inline; Esc cancels', async ({ page }) => {
  await page.getByTestId('sketch-name').click();
  await page.getByTestId('sketch-name-input').fill('Dusk idea');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('sketch-name')).toHaveText('Dusk idea');
  await page.getByTestId('sketch-name').click();
  await page.getByTestId('sketch-name-input').fill('nope');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('sketch-name')).toHaveText('Dusk idea');
});

test('tracks: select by key, M/S, volume, instrument, add, remove and undo', async ({ page }) => {
  await page.keyboard.press('3');
  await expect(page.getByTestId('track-3')).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('m');
  await page.keyboard.press('s');
  expect((await sketch(page)).tracks[2]).toMatchObject({ muted: true, solo: true });

  await page.getByTestId('track-2-instrument').selectOption('lead');
  expect((await sketch(page)).tracks[1].instrument).toBe('lead');
  await page.getByTestId('track-2-volume').fill('0.3');
  expect((await sketch(page)).tracks[1].volume).toBeCloseTo(0.3);

  await page.getByTestId('add-notes-track').click();
  await expect(page.getByTestId('track-4')).toBeVisible();
  await expect(page.getByTestId('add-chord-track')).toBeDisabled(); // one chord track (D-017)
  await page.getByTestId('track-4-remove').click();
  await expect(page.getByTestId('track-4')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('track-4')).toBeVisible();

  await page.getByTestId('track-2-name').dblclick();
  await page.getByTestId('track-2-name-input').fill('Lead line');
  await page.keyboard.press('Enter');
  expect((await sketch(page)).tracks[1].name).toBe('Lead line');
});

test('tracks stop at six', async ({ page }) => {
  for (let i = 0; i < 3; i++) await page.getByTestId('add-notes-track').click();
  await expect(page.getByTestId(/^track-\d$/)).toHaveCount(6);
  await expect(page.getByTestId('add-notes-track')).toBeDisabled();
});

test('C focuses the chord text, shortcuts are ignored while typing, Esc leaves', async ({
  page,
}) => {
  await page.keyboard.press('c');
  await expect(page.getByTestId('chord-input')).toBeFocused();
  await page.keyboard.type('m 1');
  await expect(page.getByTestId('play-button')).toHaveAttribute('data-state', 'locked');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('chord-input')).not.toBeFocused();
});

test('Ctrl+Shift+Z redoes', async ({ page }) => {
  await page.getByTestId('length').selectOption('8');
  await page.keyboard.press('Control+z');
  expect((await sketch(page)).lengthBars).toBe(4);
  await page.keyboard.press('Control+Shift+z');
  expect((await sketch(page)).lengthBars).toBe(8);
});
