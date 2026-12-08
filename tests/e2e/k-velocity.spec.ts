import { expect, type Page, test } from '@playwright/test';

// Stream K (docs/PLAN.md): velocity lane, ghost leftovers. Roll geometry as in i-melody.spec.ts:
// 48 px/beat, 56 px key gutter; the lane is a fixed 72 px strip under the roll, bars start at the note.

const velocities = (page: Page) =>
  page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.name === 'Melody');
    return t?.kind === 'notes' ? t.notes.map((n) => n.velocity) : [];
  });

/** Three C-major notes on beats 0, 1, 2, all at velocity 100 (the Melody track is empty by default). */
async function seed(page: Page) {
  await page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const t = s?.sketch.tracks.find((x) => x.name === 'Melody');
    if (!s || !t) throw new Error('no melody track');
    s.actions.addNotes(
      t.id,
      [0, 1, 2].map((b) => ({ pitch: 72, start: b * 480, duration: 240, velocity: 100 })),
    );
  });
}

const undoDepthProbe = (page: Page) => page.keyboard.press('Control+z');

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible();
});

test('the lane is off by default, toggles with Alt V and the button, and is remembered', async ({
  page,
}) => {
  await expect(page.getByTestId('velocity-lane')).toHaveCount(0);
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Alt+v');
  await expect(page.getByTestId('velocity-lane')).toBeVisible();
  await expect(page.getByTestId('roll-velocity')).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.getByTestId('app-layout')).toBeVisible();
  await expect(page.getByTestId('velocity-lane')).toBeVisible();

  await page.getByTestId('roll-velocity').click();
  await expect(page.getByTestId('velocity-lane')).toHaveCount(0);
});

test('dragging a bar sets that note’s velocity, and one undo restores it', async ({ page }) => {
  await seed(page);
  await page.getByTestId('roll-velocity').click();
  const bars = page.getByTestId('velocity-bar');
  await expect(bars).toHaveCount(3);

  const box = (await bars.nth(1).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y - 4, { steps: 4 });
  await page.mouse.move(box.x + box.width / 2, box.y - 10, { steps: 4 });
  await page.mouse.up();

  const after = await velocities(page);
  expect(after[0]).toBe(100);
  expect(after[2]).toBe(100);
  expect(after[1]).toBeGreaterThan(100);
  await expect(bars.nth(1)).toHaveAttribute('data-velocity', String(after[1]));

  await undoDepthProbe(page);
  expect(await velocities(page)).toEqual([100, 100, 100]);
});

test('a drag on a selected bar shifts the whole selection by the same amount, in one undo step', async ({
  page,
}) => {
  await seed(page);
  await page.getByTestId('roll-velocity').click();
  // Select all notes, then make the second one softer first so the offsets differ.
  await page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const t = s?.sketch.tracks.find((x) => x.name === 'Melody');
    if (!s || t?.kind !== 'notes') return;
    const second = t.notes[1];
    if (second) s.actions.updateNotes(t.id, [{ id: second.id, velocity: 60 }]);
  });
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Control+a');
  await expect(page.getByTestId('roll-note').first()).toHaveAttribute('data-selected', 'true');
  expect(await velocities(page)).toEqual([100, 60, 100]);

  const bars = page.getByTestId('velocity-bar');
  const box = (await bars.nth(0).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 12, { steps: 6 });
  await page.mouse.up();

  const after = await velocities(page);
  const d = (after[0] ?? 0) - 100;
  expect(d).toBeLessThan(0);
  expect(after).toEqual([100 + d, 60 + d, 100 + d]); // same shift, offsets kept
  await expect(page.getByTestId('roll-note').first()).toHaveAttribute('data-selected', 'true');

  await page.keyboard.press('Control+z'); // the whole drag is one step
  expect(await velocities(page)).toEqual([100, 60, 100]);
});

test('a drag past the top stops the whole selection at 127 together', async ({ page }) => {
  await seed(page);
  await page.getByTestId('roll-velocity').click();
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Control+a');
  const box = (await page.getByTestId('velocity-bar').nth(0).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y - 60, { steps: 8 });
  await page.mouse.up();
  expect(await velocities(page)).toEqual([127, 127, 127]);
});

test('chord ghosts follow the chord track’s mute and stay near the track’s home range', async ({
  page,
}) => {
  const ghosts = page.getByTestId('roll-ghost');
  await expect(ghosts.first()).toBeAttached();
  // Melody home is C5 (72): C chord tones within an octave either side show, C2 (36) does not.
  await expect(page.locator('[data-testid="roll-ghost"][data-pitch="72"]').first()).toBeAttached();
  await expect(page.locator('[data-testid="roll-ghost"][data-pitch="36"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="roll-ghost"][data-pitch="96"]')).toHaveCount(0);

  await page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const c = s?.sketch.tracks.find((x) => x.kind === 'chords');
    if (s && c) s.actions.updateTrack(c.id, { muted: true });
  });
  await expect(ghosts).toHaveCount(0);

  await page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const c = s?.sketch.tracks.find((x) => x.kind === 'chords');
    if (s && c) s.actions.updateTrack(c.id, { muted: false });
  });
  await expect(ghosts.first()).toBeAttached();
});
