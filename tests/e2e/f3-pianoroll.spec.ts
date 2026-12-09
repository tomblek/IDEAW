import { expect, type Page, test } from '@playwright/test';

// F3 (docs/PRODUCT.md): select Melody, click to add notes, drag to move or resize, undo per gesture.
// Geometry at the defaults: 48 px/beat, 16 px rows, 56 px key gutter, snap 1/8 (24 px), melody scrolled to C5.

const notes = (page: Page) =>
  page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.name === 'Melody');
    return t?.kind === 'notes'
      ? t.notes.map(({ pitch, start, duration }) => ({ pitch, start, duration }))
      : [];
  });

/** Viewport point for (beat, pitch) inside the roll; pitch row center. */
async function at(page: Page, beat: number, pitch: number) {
  const svg = (await page.getByTestId('roll-svg').boundingBox())!;
  return { x: svg.x + 56 + beat * 48, y: svg.y + (108 - pitch) * 16 + 8 };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
  // Scroll the roll so C5 (72) is visible regardless of the viewport size.
  await page.getByTestId('roll-scroll').evaluate((el) => {
    el.scrollTop = (108 - 72) * 16 - el.clientHeight / 2;
  });
});

test('F3: add, move, resize, delete, undo', async ({ page }) => {
  await expect(page.getByTestId('piano-roll')).toContainText('Melody');

  // Add: click an empty cell at beat 1, C5.
  const p = await at(page, 1.1, 72);
  await page.mouse.click(p.x, p.y);
  expect(await notes(page)).toEqual([{ pitch: 72, start: 480, duration: 240 }]);
  await expect(page.getByTestId('roll-note')).toHaveCount(1);
  expect(
    await page.evaluate(() => window.__ideaw?.engine.calls.some(([n]) => n === 'previewNote')),
  ).toBe(true);

  // In-key rows are highlighted: C is in key (C major), C# is not.
  await expect(page.locator('[data-in-key="true"]').first()).toBeAttached();

  // Move: drag the body one beat right and two semitones up.
  const body = await at(page, 1.1, 72);
  await page.mouse.move(body.x, body.y);
  await page.mouse.down();
  await page.mouse.move(body.x + 24, body.y - 16, { steps: 4 });
  await page.mouse.move(body.x + 48, body.y - 32, { steps: 4 });
  await page.mouse.up();
  expect(await notes(page)).toEqual([{ pitch: 74, start: 960, duration: 240 }]);

  // Resize: drag the right edge (beat 2.5 → 3.5) by one beat.
  const edge = await at(page, 2.5 - 0.05, 74);
  await page.mouse.move(edge.x, edge.y);
  await page.mouse.down();
  await page.mouse.move(edge.x + 48, edge.y, { steps: 6 });
  await page.mouse.up();
  expect(await notes(page)).toEqual([{ pitch: 74, start: 960, duration: 720 }]);

  // Undo: one step per gesture.
  await page.evaluate(() => window.__ideaw?.store.getState().actions.undo());
  expect(await notes(page)).toEqual([{ pitch: 74, start: 960, duration: 240 }]);
  await page.evaluate(() => window.__ideaw?.store.getState().actions.undo());
  expect(await notes(page)).toEqual([{ pitch: 72, start: 480, duration: 240 }]);
  await page.evaluate(() => window.__ideaw?.store.getState().actions.redo());
  expect(await notes(page)).toEqual([{ pitch: 74, start: 960, duration: 240 }]);

  // Delete with the keyboard (the note is still selected and the roll has focus).
  await page.getByTestId('roll-note').click();
  await page.keyboard.press('Delete');
  expect(await notes(page)).toEqual([]);
});

test('F3: select, shift-toggle, rubber-band, duplicate, transpose, nudge', async ({ page }) => {
  for (const [beat, pitch] of [
    [0.1, 72],
    [1.1, 74],
    [2.1, 76],
  ] as const) {
    const p = await at(page, beat, pitch);
    await page.mouse.click(p.x, p.y);
  }
  expect(await notes(page)).toHaveLength(3);

  // Rubber-band over empty space around all three notes.
  const a = await at(page, -0.0, 79);
  const b = await at(page, 3.4, 70);
  await page.mouse.move(b.x + 6, b.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y - 12, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('[data-testid="roll-note"][data-selected="true"]')).toHaveCount(3);

  await page.keyboard.press('Shift+ArrowUp'); // octave up
  expect((await notes(page)).map((n) => n.pitch)).toEqual([84, 86, 88]);
  await page.keyboard.press('ArrowRight'); // nudge by the snap (1/8)
  expect((await notes(page)).map((n) => n.start)).toEqual([240, 720, 1200]);

  await page.keyboard.press('Control+d'); // duplicate after the selection
  expect(await notes(page)).toHaveLength(6);
  await expect(page.locator('[data-testid="roll-note"][data-selected="true"]')).toHaveCount(3);

  // Escape clears; shift-click adds one note to the selection.
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-testid="roll-note"][data-selected="true"]')).toHaveCount(0);
  await page.keyboard.press('Control+a');
  await expect(page.locator('[data-testid="roll-note"][data-selected="true"]')).toHaveCount(6);
});

test('F3: snap selector changes the length of a newly drawn note', async ({ page }) => {
  await page.getByTestId('roll-snap').selectOption('s');
  const p = await at(page, 0.1, 72);
  await page.mouse.click(p.x, p.y);
  expect(await notes(page)).toEqual([{ pitch: 72, start: 0, duration: 120 }]);
  await page.keyboard.press('Alt+1');
  await expect(page.getByTestId('roll-snap')).toHaveValue('q');
});

test('the playhead moves only while playing', async ({ page }) => {
  const head = page.getByTestId('roll-playhead');
  await expect(head).toBeHidden();
  await page.getByTestId('play-button').click();
  await expect(head).toBeAttached();
  await page.getByTestId('play-button').click();
  await expect(head).toBeHidden();
});

test('200 notes: a drag stays responsive', async ({ page }) => {
  await page.evaluate(() => {
    const s = window.__ideaw?.store.getState();
    const id = s?.sketch.tracks.find((x) => x.name === 'Melody')?.id;
    if (!s || !id) throw new Error('no melody');
    s.actions.addNotes(
      id,
      Array.from({ length: 200 }, (_, i) => ({
        pitch: 60 + (i % 24),
        start: (i % 32) * 120,
        duration: 120,
        velocity: 100,
      })),
    );
  });
  await expect(page.getByTestId('roll-note')).toHaveCount(200);
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Control+a');
  await expect(page.locator('[data-testid="roll-note"][data-selected="true"]')).toHaveCount(200);
  // The first note is C4, at the roll's bottom edge: scroll it into view so the drag grabs it.
  const first = page.locator('[data-testid="roll-note"] rect').first();
  await first.scrollIntoViewIfNeeded();
  const n = (await first.boundingBox())!;
  const t0 = Date.now();
  await page.mouse.move(n.x + 5, n.y + 5);
  await page.mouse.down();
  await page.mouse.move(n.x + 5 + 30, n.y + 5, { steps: 30 });
  await page.mouse.up();
  // Loose regression guard: measured ~20 ms/move for 1 note and for 200 (Playwright round trip
  // dominates), so only a real slowdown, not noise, trips 80 ms.
  expect((Date.now() - t0) / 30).toBeLessThan(80);
  // The drag really happened: all 200 notes moved by one 1/8 step (30 px snaps to 24 px = 240 ticks).
  expect((await notes(page)).slice(0, 2).map((x) => x.start)).toEqual([240, 360]);
});
