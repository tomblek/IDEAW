import { expect, test } from '@playwright/test';

// M1 integration: checks that only make sense with the streams combined. Fake engine, so no sound.
test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
});

test('chord blocks line up with the piano roll bars', async ({ page }) => {
  const x = async (id: string, edge: 'left' | 'right') =>
    page
      .getByTestId(id)
      .evaluate((el, e) => el.getBoundingClientRect()[e as 'left' | 'right'], edge);

  // The first block starts where the roll's timeline starts (right of the key gutter)...
  const timelineStart = await x('roll-gutter', 'right');
  expect(Math.abs((await x('chord-block-0', 'left')) - timelineStart)).toBeLessThan(2);
  // ...and the last one ends at the loop end (4 bars in the default sketch). Each block is drawn 2px
  // narrower than its span to leave a visible gap (ChordBlocks), hence the + 2.
  const loopEnd = await x('roll-loop-end', 'left');
  expect(Math.abs((await x('chord-block-3', 'right')) + 2 - loopEnd)).toBeLessThan(1);
});

test('C focuses the chord input and Esc leaves it', async ({ page }) => {
  await page.getByTestId('roll-scroll').click({ position: { x: 300, y: 200 } });
  await page.keyboard.press('Escape');
  await page.keyboard.press('c');
  await expect(page.getByTestId('chord-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('chord-input')).not.toBeFocused();
});
