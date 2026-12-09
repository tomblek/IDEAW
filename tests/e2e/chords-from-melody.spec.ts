import { expect, type Page, test } from '@playwright/test';

// Phase 3, "Chords from melody": pick bars on the bar strip (or select notes), press Chords, reroll.
// Geometry as in f3-pianoroll.spec.ts: 48 px/beat, 56 px key gutter; 4/4, so a bar is 192 px.

const chordText = (page: Page) =>
  page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.kind === 'chords');
    return t?.kind === 'chords' ? t.text : '';
  });

/** Bar 2 is F A C, bar 3 is G B D (whole-bar arpeggios on the Melody track). */
async function writeMelody(page: Page) {
  await page.evaluate(() => {
    const store = window.__ideaw?.store;
    const s = store?.getState();
    const melody = s?.sketch.tracks.find((t) => t.name === 'Melody');
    if (!s || !melody) throw new Error('no melody track');
    s.actions.selectTrack(melody.id);
    const q = 480;
    const arp = (bar: number, pitches: number[]) =>
      pitches.map((pitch, i) => ({
        pitch,
        start: bar * 4 * q + i * q,
        duration: q,
        velocity: 100,
      }));
    s.actions.addNotes(melody.id, [...arp(1, [65, 69, 72, 69]), ...arp(2, [67, 71, 74, 71])]);
  });
}

async function barX(page: Page, bar: number) {
  const strip = (await page.getByTestId('roll-bars').boundingBox())!;
  return { x: strip.x + 56 + bar * 192 + 20, y: strip.y + strip.height / 2 };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
  await writeMelody(page);
});

test('drag over bars, press Chords: only those bars get chords that fit; Reroll gives another take', async ({
  page,
}) => {
  const before = await chordText(page);
  expect(before.replace(/\s+/g, ' ').trim()).toBe('C Am F G');
  const button = page.getByTestId('tool-harmonize');
  await expect(button).toBeDisabled(); // nothing picked yet

  const a = await barX(page, 1);
  const b = await barX(page, 2);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  const sel = page.getByTestId('roll-bars-sel');
  await expect(sel).toHaveAttribute('data-from', '1');
  await expect(sel).toHaveAttribute('data-to', '3');

  await expect(button).toHaveText('Chords');
  await button.click();
  const first = await chordText(page);
  expect(first).toBe('| C | F | G | G |'); // seed 0, the best fit; bars 1 and 4 are untouched
  await expect(button).toHaveText('Reroll');
  await expect(page.getByTestId('harmonize-take')).toHaveText('take 1');

  await button.click();
  const second = await chordText(page);
  expect(second).not.toBe(first);
  expect(second.startsWith('| C |')).toBe(true);
  expect(second.endsWith('| G |')).toBe(true);
  await expect(page.getByTestId('harmonize-take')).toHaveText(/take \d+/);

  // Each take is its own undo step.
  await page.keyboard.press('Control+z');
  expect(await chordText(page)).toBe(first);
  await page.keyboard.press('Control+z');
  expect(await chordText(page)).toBe(before);
});

test('Alt+H uses the bars of the selected notes; Escape clears the bar range', async ({ page }) => {
  // Click bar 3 on the strip, then Escape in the roll clears it.
  const c = await barX(page, 2);
  await page.mouse.click(c.x, c.y);
  await expect(page.getByTestId('roll-bars-sel')).toHaveAttribute('data-from', '2');
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('roll-bars-sel')).toHaveCount(0);

  // Select all notes (bars 2–3) and press Alt+H.
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Alt+h');
  expect(await chordText(page)).toBe('| C | F | G | G |');
});
