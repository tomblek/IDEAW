// F4 Keep: edit, reload, same state; the sketchbook lists every sketch, newest first.
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

const sketch = (page: Page) =>
  page.evaluate(() => window.__ideaw?.store.getState().sketch as unknown as Record<string, any>);
const rows = (page: Page) => page.getByTestId('sketch-row');
const rowNames = (page: Page) => rows(page).locator('span:first-child').allInnerTexts();

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
  await expect(rows(page)).toHaveCount(1); // the first sketch is saved at boot
});

test('F4: edit, reload, and the sketch is exactly as left', async ({ page }) => {
  await page.getByTestId('bpm').fill('133');
  await page.getByTestId('bpm').press('Enter');
  await page.evaluate(() => {
    const { store } = window.__ideaw ?? {};
    const s = store?.getState();
    const chords = s?.sketch.tracks[0];
    if (chords) s?.actions.setChordText(chords.id, '| Dm7 G7 | Cmaj7 |');
    const melody = s?.sketch.tracks[1];
    if (melody)
      s?.actions.addNotes(melody.id, [{ pitch: 67, start: 0, duration: 480, velocity: 90 }]);
  });
  const before = await sketch(page);
  // No waiting for the 500 ms debounce: closing the tab must be enough. Reload fires pagehide.
  await page.reload();
  await expect(page.getByTestId('app-layout')).toBeVisible();
  const after = await sketch(page);
  expect(after.id).toBe(before.id);
  expect(after.bpm).toBe(133);
  expect(after.tracks[0].text).toBe('| Dm7 G7 | Cmaj7 |');
  expect(after.tracks[1].notes).toHaveLength(1);
  expect(after).toEqual(before);
});

test('Alt+N starts a new sketch, the list is newest first, and a sketch can be reopened', async ({
  page,
}) => {
  const first = await sketch(page);
  await page.keyboard.press('Alt+KeyN');
  await expect(rows(page)).toHaveCount(2);
  const second = await sketch(page);
  expect(second.id).not.toBe(first.id);
  await expect(rows(page).first()).toHaveAttribute('data-current', 'true');
  // Open the older sketch again
  await rows(page).nth(1).getByRole('button').first().click();
  await expect.poll(async () => (await sketch(page)).id).toBe(first.id);
  // ... and it stays the one that reopens after a reload
  await page.reload();
  await expect(page.getByTestId('app-layout')).toBeVisible();
  expect((await sketch(page)).id).toBe(first.id);
});

test('duplicate as a variation, rename, delete with undo', async ({ page }) => {
  const original = await sketch(page);
  await rows(page).first().hover();
  await rows(page).first().getByRole('button', { name: 'Variation' }).click();
  await expect(rows(page)).toHaveCount(2);
  const copy = await sketch(page);
  expect(copy.id).not.toBe(original.id);
  expect(copy.name).toBe(`${original.name} 2`);
  expect(copy.tracks.map((t: any) => t.name)).toEqual(original.tracks.map((t: any) => t.name));

  // Rename the copy
  await rows(page).first().hover();
  await rows(page).first().getByRole('button', { name: 'Rename' }).click();
  await page.getByLabel('Sketch name').fill('Dreamy');
  await page.getByLabel('Sketch name').press('Enter');
  await expect.poll(async () => (await sketch(page)).name).toBe('Dreamy');

  // Delete the open sketch, then undo
  await rows(page).first().hover();
  await rows(page).first().getByRole('button', { name: 'Delete' }).click();
  await expect(rows(page)).toHaveCount(1);
  expect((await sketch(page)).id).toBe(original.id);
  await page.getByTestId('sketch-undo-delete').click();
  await expect(rows(page)).toHaveCount(2);
  expect((await sketch(page)).name).toBe('Dreamy');
  expect(await rowNames(page)).toContain('Dreamy');
});

test('JSON export and import round-trip a sketch', async ({ page }, testInfo) => {
  await page.getByTestId('bpm').fill('111');
  await page.getByTestId('bpm').press('Enter');
  const original = await sketch(page);
  await rows(page).first().hover();
  const download = page.waitForEvent('download');
  await rows(page).first().getByRole('button', { name: 'Export' }).click();
  const file = testInfo.outputPath('one.ideaw.json');
  await (await download).saveAs(file);
  const json = JSON.parse(readFileSync(file, 'utf8'));
  expect(json.sketches[0].id).toBe(original.id);
  expect(json.sketches[0].bpm).toBe(111);

  // Importing a sketch that already exists never overwrites it: it arrives as a new sketch.
  await page.getByTestId('sketch-import-input').setInputFiles(file);
  await expect(rows(page)).toHaveCount(2);
  const imported = await sketch(page);
  expect(imported.id).not.toBe(original.id);
  expect(imported.bpm).toBe(111);

  // A broken file says so and changes nothing
  await page.getByTestId('sketch-import-input').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('nope'),
  });
  await expect(page.getByTestId('sketch-toast')).toContainText('not valid JSON');
  await expect(rows(page)).toHaveCount(2);
});
