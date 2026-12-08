import { expect, type Page, test } from '@playwright/test';

// Stream L: the idea generator, the closed-by-default chord picker and the textarea's undo. Fake engine, so no sound.
const snapshot = (page: Page) =>
  page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const tracks = s?.sketch.tracks ?? [];
    const chords = tracks.find((t) => t.kind === 'chords');
    const melody = tracks.find((t) => t.kind === 'notes' && t.instrument !== 'bass');
    return {
      text: chords?.kind === 'chords' ? chords.text : '',
      notes: melody?.kind === 'notes' ? melody.notes.length : -1,
      canUndo: s?.canUndo ?? false,
    };
  });

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
});

test('the chord picker starts closed and Shift+C toggles it', async ({ page }) => {
  await expect(page.getByTestId('pick-root-C')).toBeHidden();
  await page.keyboard.press('Shift+C');
  await expect(page.getByTestId('pick-root-C')).toBeVisible();
  await page.keyboard.press('Shift+C');
  await expect(page.getByTestId('pick-root-C')).toBeHidden();
  // The choice is remembered across a reload.
  await page.getByTestId('picker-toggle').click();
  await page.reload();
  await expect(page.getByTestId('app-layout')).toBeVisible();
  await expect(page.getByTestId('pick-root-C')).toBeVisible();
});

test('Idea replaces the chords and the melody, and one undo restores both', async ({ page }) => {
  const before = await snapshot(page);
  expect(before.notes).toBe(0);
  await page.getByTestId('idea-roll').click();
  const after = await snapshot(page);
  expect(after.text).not.toBe(before.text);
  expect(after.text).toMatch(/^\|( .+ \|)+$/);
  expect(after.notes).toBeGreaterThan(0);
  await expect(page.getByTestId('chord-errors').locator('li')).toHaveCount(0);

  await page.getByTestId('undo').click();
  expect(await snapshot(page)).toMatchObject({ text: before.text, notes: 0 });
  await page.getByTestId('redo').click();
  expect(await snapshot(page)).toMatchObject({ text: after.text, notes: after.notes });
});

test('Shift+I rolls an idea from the keyboard; Shift+click on Idea keeps the chords', async ({
  page,
}) => {
  await page.keyboard.press('Shift+I');
  const rolled = await snapshot(page);
  expect(rolled.notes).toBeGreaterThan(0);
  expect(rolled.text).not.toBe('C Am F G');

  await page.getByTestId('idea-roll').click({ modifiers: ['Shift'] });
  const rerolled = await snapshot(page);
  expect(rerolled.text).toBe(rolled.text);
  expect(rerolled.notes).toBeGreaterThan(0);
  await page.getByTestId('undo').click();
  expect(await snapshot(page)).toMatchObject({ text: rolled.text, notes: rolled.notes });
});

test('Ctrl+Z inside the chord text goes through the store history', async ({ page }) => {
  const input = page.getByTestId('chord-input');
  await input.fill('| Dm7 | G7 |');
  const typed = await snapshot(page);
  expect(typed.text).toBe('| Dm7 | G7 |');
  await input.press('Control+z');
  expect((await snapshot(page)).text).toBe('C Am F G');
  await input.press('Control+Shift+z');
  expect((await snapshot(page)).text).toBe('| Dm7 | G7 |');
});
