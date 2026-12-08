import { expect, type Page, test } from '@playwright/test';

// Stream H: chord rhythm patterns, auto-bass and `?` suggestions. Fake engine, so no sound.
const state = (page: Page) =>
  page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const tracks = s?.sketch.tracks ?? [];
    const chords = tracks.find((t) => t.kind === 'chords');
    return {
      text: chords?.kind === 'chords' ? chords.text : '',
      pattern: chords?.kind === 'chords' ? chords.voicing.pattern : '',
      bass: tracks.find((t) => t.kind === 'notes' && t.instrument === 'bass'),
      canUndo: s?.canUndo ?? false,
    };
  });

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
});

test('pattern selector changes the chord voicing pattern', async ({ page }) => {
  await page.getByTestId('pattern-select').selectOption('arp-up');
  expect((await state(page)).pattern).toBe('arp-up');
});

test('Fill bass writes the bass track in one undo step', async ({ page }) => {
  await page.getByTestId('bass-style').selectOption('root-8ths');
  await page.getByTestId('bass-fill').click();
  let { bass } = await state(page);
  // C Am F G in a 4-bar loop at 8 notes per bar.
  expect(bass?.kind === 'notes' ? bass.notes.length : 0).toBe(32);
  await page.keyboard.press('Control+z');
  ({ bass } = await state(page));
  expect(bass?.kind === 'notes' ? bass.notes.length : -1).toBe(0);
});

test('a ? slot offers three chords; a click fills it in', async ({ page }) => {
  await page.getByTestId('chord-input').fill('C ?');
  const chips = page.getByTestId('chord-suggest').getByRole('button');
  await expect(chips).toHaveText(['F', 'G', 'Am']);
  await expect(page.getByTestId('chord-errors')).toBeEmpty();
  await page.getByTestId('suggest-1').click();
  expect((await state(page)).text).toBe('C G');
  await expect(page.getByTestId('chord-suggest')).toHaveCount(0);
});
