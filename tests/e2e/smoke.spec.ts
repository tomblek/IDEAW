import { expect, type Page, test } from '@playwright/test';

/** The engine calls recorded by the fake engine (`?engine=fake`), by name. */
const calls = (page: Page) =>
  page.evaluate(() => window.__ideaw?.engine.calls.map(([name]) => name) ?? []);

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
});

test('F1: the app loads with every region and the default sketch', async ({ page }) => {
  for (const id of [
    'app-layout',
    'transport',
    'track-list',
    'chord-lane',
    'piano-roll',
    'sketchbook',
  ]) {
    await expect(page.getByTestId(id)).toBeVisible();
  }
  await expect(page.getByTestId('sketch-name')).toHaveText(/^Sketch \d\d-\d\d \d\d:\d\d$/);
  await expect(page.getByTestId('chord-input')).toHaveValue('C Am F G');
  await expect(page.getByTestId(/^track-\d$/)).toHaveCount(3);
  // Melody is selected, so the piano roll shows it.
  await expect(page.getByTestId('piano-roll')).toContainText('Melody');
});

test('F1: Play and Stop toggle the engine, and Space does the same', async ({ page }) => {
  const play = page.getByTestId('play-button');
  await expect(play).toHaveAttribute('data-state', 'locked');

  await play.click(); // the first click unlocks audio, then plays
  await expect(play).toHaveAttribute('data-state', 'playing');
  await play.click();
  await expect(play).toHaveAttribute('data-state', 'stopped');

  // Space works even while the Play button still has focus (no double toggle).
  await page.keyboard.press('Space');
  await expect(play).toHaveAttribute('data-state', 'playing');
  await page.keyboard.press('Space');
  await expect(play).toHaveAttribute('data-state', 'stopped');

  expect(await calls(page)).toEqual(expect.arrayContaining(['unlock', 'play', 'stop']));
});

test('F1: the engine is handed the default C Am F G progression', async ({ page }) => {
  const text = await page.evaluate(() => {
    const setSketch = window.__ideaw?.engine.calls.filter(([n]) => n === 'setSketch').at(-1);
    const sketch = setSketch?.[1][0] as { tracks: Array<{ kind: string; text?: string }> };
    return sketch.tracks.find((t) => t.kind === 'chords')?.text;
  });
  expect(text).toBe('C Am F G');
});

test('typing in the chord lane updates the sketch, flags a bad chord and ignores Space', async ({
  page,
}) => {
  const input = page.getByTestId('chord-input');
  await input.fill('Dm7 Xyz G7');
  await expect(page.getByTestId('chord-errors')).toContainText('Unknown chord "Xyz"');

  await input.focus();
  await page.keyboard.press('Space'); // a space typed into the text box, not Play
  await expect(page.getByTestId('play-button')).toHaveAttribute('data-state', 'locked');

  const text = await page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.kind === 'chords');
    return t?.kind === 'chords' ? t.text : null;
  });
  expect(text).toBe('Dm7 Xyz G7 ');
});

test('selecting a track changes the piano roll', async ({ page }) => {
  await page.getByTestId('track-3').click();
  await expect(page.getByTestId('track-3')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('piano-roll')).toContainText('Bass');
});

test('the sketch survives a reload', async ({ page }) => {
  await page.getByTestId('chord-input').fill('Em7 A7 Dmaj7');
  await page.waitForTimeout(500); // the temporary localStorage save is debounced (300 ms)
  await page.reload();
  await expect(page.getByTestId('chord-input')).toHaveValue('Em7 A7 Dmaj7');
});
