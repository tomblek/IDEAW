// Stream J: tap tempo, the Ctrl/⌘ K switcher, Click state through a count-in, distinct new-sketch names.
import { expect, type Page, test } from '@playwright/test';

const bpm = (page: Page) => page.evaluate(() => window.__ideaw?.store.getState().sketch.bpm ?? 0);
const clickCalls = (page: Page) =>
  page.evaluate(
    () =>
      window.__ideaw?.engine.calls
        .filter(([name]) => name === 'setMetronome')
        .map(([, args]) => args[0]) ?? [],
  );

test.beforeEach(async ({ page }) => {
  // Start clean, but only once per tab, so a reload inside a test keeps what the test saved.
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('j-clean')) {
      localStorage.clear();
      sessionStorage.setItem('j-clean', '1');
    }
  });
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
  await expect(page.getByTestId('sketch-row')).toHaveCount(1);
});

test('tapping four times at ~120 BPM sets the tempo, in one undo step', async ({ page }) => {
  expect(await bpm(page)).toBe(100);
  await page.getByTestId('tap-tempo').click();
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(500);
    await page.keyboard.press('t');
  }
  const tapped = await bpm(page);
  expect(tapped).toBeGreaterThan(105);
  expect(tapped).toBeLessThan(135);
  await page.keyboard.press('Control+z');
  expect(await bpm(page)).toBe(100); // not 4 steps, not 3: the whole session is one
});

test('Ctrl K opens the switcher; type, arrow and Enter open another sketch; Esc closes', async ({
  page,
}) => {
  const first = await page.getByTestId('sketch-name').innerText();
  await page.getByTestId('sketch-name').click(); // put the focus somewhere to be restored
  await page.keyboard.press('Escape');
  await page.keyboard.press('Alt+n');
  await expect(page.getByTestId('sketch-row')).toHaveCount(2);
  const second = await page.evaluate(() => window.__ideaw?.store.getState().sketch.name ?? '');
  expect(second).not.toBe(first); // two sketches in the same minute still get different names

  await page.keyboard.press('Control+k');
  await expect(page.getByTestId('switcher')).toBeVisible();
  await expect(page.getByTestId('switcher-input')).toBeFocused();
  await expect(page.getByTestId('switcher-item')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('switcher')).toHaveCount(0);

  await page.keyboard.press('Control+k');
  await page.keyboard.type(first);
  // "<first> (2)" contains the first name too: both match, newest (the open one) on top
  await expect(page.getByTestId('switcher-item')).toHaveCount(2);
  await expect(page.getByTestId('switcher-item').first()).toHaveAttribute('data-active', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('switcher')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => window.__ideaw?.store.getState().sketch.name))
    .toBe(first);
  // opening a sketch clears the undo history (D-046)
  await expect(page.getByTestId('undo')).toBeDisabled();
});

// Needs the hub to pass `getMetronome` to createInput in main.tsx; enable it at integration.
test.fixme('Click stays on through a count-in', async ({ page }) => {
  await page.getByTestId('bpm').fill('240'); // a one-bar count-in lasts 1 s
  await page.getByTestId('bpm').press('Enter');
  await page.getByTestId('metronome').click();
  await expect(page.getByTestId('metronome')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Shift+K');
  await page.keyboard.press('r');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('record')).toHaveAttribute('data-status', 'recording', {
    timeout: 3000,
  });
  expect((await clickCalls(page)).at(-1)).toBe(true);
  // and it is remembered across a reload
  await page.reload();
  await expect(page.getByTestId('metronome')).toHaveAttribute('aria-pressed', 'true');
});
