import { expect, test } from '@playwright/test';

// F6 "Play it in": arm, play notes on the computer keyboard over the loop, the notes land quantized.
// The fake engine's playhead is stuck at 0, so each test moves it by hand.
const setPos = (page: import('@playwright/test').Page, tick: number) =>
  page.evaluate((t) => {
    const engine = window.__ideaw?.engine;
    if (engine) engine.getPositionTicks = () => t;
  }, tick);
const melodyNotes = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.kind === 'notes');
    return t?.kind === 'notes' ? t.notes.map((n) => [n.pitch, n.start, n.duration]) : [];
  });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
  await page.getByTestId('bpm').fill('240'); // a one-bar count-in lasts 1 s
  await page.getByTestId('bpm').press('Enter');
});

test('keys mode plays the selected track and frees the letters from shortcuts', async ({
  page,
}) => {
  await page.keyboard.press('a'); // not in keys mode: no note
  await page.keyboard.press('Shift+K');
  await expect(page.getByTestId('keys-mode')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.down('a');
  await page.keyboard.up('a');
  await page.keyboard.press('x'); // octave up
  await page.keyboard.down('a');
  await page.keyboard.up('a');
  const calls = await page.evaluate(() =>
    window.__ideaw?.engine.calls
      .filter(([n]) => n === 'startNote' || n === 'stopNote')
      .map(([n, a]) => [n, a[1]]),
  );
  expect(calls).toEqual([
    ['startNote', 60],
    ['stopNote', 60],
    ['startNote', 72],
    ['stopNote', 72],
  ]);
  // K is the metronome shortcut, but in keys mode it is a piano key
  await page.keyboard.press('k');
  const metronome = await page.evaluate(
    () =>
      window.__ideaw?.engine.calls.filter(([n, a]) => n === 'setMetronome' && a[0] === true).length,
  );
  expect(metronome).toBe(0);
});

test('R arms, Space starts a one-bar count-in, and the take lands quantized as one undo step', async ({
  page,
}) => {
  await page.keyboard.press('Shift+K');
  await page.keyboard.press('r');
  await expect(page.getByTestId('record')).toHaveAttribute('data-status', 'armed');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('record')).toHaveAttribute('data-status', 'countin');
  await expect(page.getByTestId('record')).toHaveAttribute('data-status', 'recording', {
    timeout: 3000,
  });

  await setPos(page, 250);
  await page.keyboard.down('a');
  await setPos(page, 730);
  await page.keyboard.up('a');
  await setPos(page, 960);
  await page.keyboard.down('d');
  await setPos(page, 1440);
  await page.keyboard.up('d');

  await page.keyboard.press('Space'); // stop ends the take
  await expect(page.getByTestId('record')).toHaveAttribute('data-status', 'idle');
  expect(await melodyNotes(page)).toEqual([
    [60, 240, 480],
    [64, 960, 480],
  ]);

  await page.keyboard.press('Control+z');
  expect(await melodyNotes(page)).toEqual([]);
});
