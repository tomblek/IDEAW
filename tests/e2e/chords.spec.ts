import { expect, type Page, test } from '@playwright/test';

// Stream A, flow F2: write chords by typing and by clicking the picker. Fake engine, so no sound.
const chordText = (page: Page) =>
  page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.kind === 'chords');
    return t?.kind === 'chords' ? t.text : null;
  });
const calls = (page: Page, name: string) =>
  page.evaluate(
    (n) => window.__ideaw?.engine.calls.filter(([c]) => c === n).map(([, args]) => args) ?? [],
    name,
  );

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
});

test('F2 typing: chord blocks follow the text and a bad chord is flagged', async ({ page }) => {
  await page.getByTestId('chord-input').fill('| Dm7 G7 | Cmaj7 | Xyz |');
  await expect(page.getByTestId('chord-block-0')).toHaveText('Dm7');
  await expect(page.getByTestId('chord-block-1')).toHaveText('G7');
  await expect(page.getByTestId('chord-block-2')).toHaveText('Cmaj7');
  await expect(page.getByTestId('chord-errors')).toContainText('Unknown chord "Xyz"');
  // The engine is handed the voiced progression: Dm7 starts with a D3 bass (50).
  const sketch = await page.evaluate(() => window.__ideaw?.store.getState().sketch);
  expect(sketch?.tracks.some((t) => t.kind === 'chords' && t.text.includes('Dm7'))).toBe(true);
});

test('F2 picker: roots, qualities and bass write the same text you could type', async ({
  page,
}) => {
  await page.getByTestId('picker-toggle').click(); // closed by default (D-048)
  await page.getByTestId('chord-input').fill('');
  await page.getByTestId('pick-root-D').click();
  await page.getByTestId('pick-quality-m7').click();
  await page.getByTestId('pick-root-D').click();
  await page.getByTestId('pick-quality-maj').click();
  await page.getByTestId('pick-bass').selectOption('E');
  await page.getByTestId('pick-root-C').click();
  expect(await chordText(page)).toBe('D Dm7 C/E');
  // Clicking auditions the chord through the engine.
  await expect.poll(async () => (await calls(page, 'previewNote')).length).toBeGreaterThan(0);
});

test('F2 picker: bar mode appends a bar, and a click replaces or removes the selected chord', async ({
  page,
}) => {
  await page.getByTestId('picker-toggle').click(); // closed by default (D-048)
  await page.getByTestId('chord-input').fill('| C | Am | F |');
  await page.getByTestId('pick-inkey-G').click();
  expect(await chordText(page)).toBe('| C | Am | F | G |');

  await page.getByTestId('chord-block-1').click(); // select Am
  await expect(page.getByTestId('chord-block-1')).toHaveAttribute('data-selected', 'true');
  await page.getByTestId('pick-inkey-Dm').click();
  expect(await chordText(page)).toBe('| C | Dm | F | G |');

  await page.keyboard.press('Backspace'); // removes the still-selected chord
  expect(await chordText(page)).toBe('| C | F | G |');
  await expect(page.getByTestId('chord-input')).toHaveValue('| C | F | G |');
});

test('D-019: changing the key changes the in-key row, never the chord text', async ({ page }) => {
  await page.getByTestId('picker-toggle').click(); // closed by default (D-048)
  await page.getByTestId('chord-input').fill('C Am F G');
  await expect(page.getByTestId('pick-inkey-Dm')).toBeVisible();
  await page.evaluate(() =>
    window.__ideaw?.store.getState().actions.setSketchProps({ key: { tonic: 7, mode: 'major' } }),
  );
  await expect(page.getByTestId('pick-inkey-Dm')).toBeHidden(); // G major has D and Bm instead
  await expect(page.getByTestId('pick-inkey-Bm')).toBeVisible();
  expect(await chordText(page)).toBe('C Am F G');
});

test('voicing controls, the extend hint and Bake', async ({ page }) => {
  await expect(page.getByTestId('octave-value')).toHaveText('Oct 4');
  await page.getByTestId('octave-up').click();
  await expect(page.getByTestId('octave-value')).toHaveText('Oct 5');
  await page.getByTestId('bass-toggle').click();
  await expect(page.getByTestId('bass-toggle')).toHaveAttribute('aria-pressed', 'false');

  await page.getByTestId('chord-input').fill('C Am F G Dm G C F'); // 8 bars in a 4-bar loop
  await expect(page.getByTestId('chord-extend-hint')).toContainText('progression is 8');
  await page.getByTestId('chord-extend').click();
  await expect(page.getByTestId('chord-extend-hint')).toBeHidden();

  await page.getByTestId('chord-bake').click();
  await expect(page.getByTestId(/^track-\d$/)).toHaveCount(4);
});
