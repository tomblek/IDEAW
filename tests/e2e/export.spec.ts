import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
});

test('F5: Ctrl+E opens the menu; MIDI downloads as <name>.mid with a valid header', async ({
  page,
}) => {
  await page.getByTestId('sketch-name').click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Idea one');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+e');
  await expect(page.getByTestId('export-menu')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByTestId('export-midi').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Idea one.mid');
  const bytes = await readFile((await file.path()) ?? '');
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('MThd');
  await expect(page.getByTestId('export-status')).toHaveText('MIDI saved');
});

test('copy chord text puts the chord track text on the clipboard', async ({ page }) => {
  await page.getByTestId('export-button').click();
  await page.getByTestId('export-chords').click();
  await expect(page.getByTestId('export-status')).toHaveText('Chord text copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('C Am F G');
});

test('Esc closes the menu; the fake engine cannot render WAV and says so', async ({ page }) => {
  await page.getByTestId('export-button').click();
  await page.getByTestId('export-loops-4').click();
  await page.getByTestId('export-wav').click();
  await expect(page.getByTestId('export-status')).toContainText('cannot render');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('export-menu')).toBeHidden();
});

test('WAV with the real engine downloads a 16-bit/44.1 kHz file of the right length', async ({
  page,
}) => {
  await page.goto('/'); // real Tone engine: offline rendering needs no audio device
  await page.getByTestId('export-button').click();
  await page.getByTestId('export-loops-2').click();
  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByTestId('export-wav').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/ x2\.wav$/);
  const bytes = await readFile((await file.path()) ?? '');
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('RIFF');
  expect(bytes.readUInt32LE(24)).toBe(44100);
  expect(bytes.readUInt16LE(34)).toBe(16);
  // default sketch: 4 bars of 4/4 at its bpm; 2 loops + 2 s tail
  const bpm = Number(await page.getByTestId('bpm').inputValue());
  const seconds = 2 * 4 * 4 * (60 / bpm) + 2;
  const frames = bytes.readUInt32LE(40) / 4;
  expect(Math.abs(frames / 44100 - seconds)).toBeLessThan(0.1);
  // the render is not silent
  let peak = 0;
  for (let i = 44; i < bytes.length; i += 2) peak = Math.max(peak, Math.abs(bytes.readInt16LE(i)));
  expect(peak).toBeGreaterThan(500);
});
