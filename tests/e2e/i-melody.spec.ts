import { expect, type Page, test } from '@playwright/test';

// Stream I (docs/PLAN.md): chord-tone ghosts, scale snap, melody tools, draw mode and length presets.
// Geometry as in f3-pianoroll.spec.ts: 48 px/beat, 16 px rows, 56 px key gutter, snap 1/8 (24 px), C major.

const notes = (page: Page) =>
  page.evaluate(() => {
    const t = window.__ideaw?.store.getState().sketch.tracks.find((x) => x.name === 'Melody');
    return t?.kind === 'notes'
      ? t.notes.map(({ pitch, start, duration }) => ({ pitch, start, duration }))
      : [];
  });

async function at(page: Page, beat: number, pitch: number) {
  const svg = (await page.getByTestId('roll-svg').boundingBox())!;
  return { x: svg.x + 56 + beat * 48, y: svg.y + (108 - pitch) * 16 + 8 };
}

async function click(page: Page, beat: number, pitch: number) {
  const p = await at(page, beat, pitch);
  await page.mouse.click(p.x, p.y);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?engine=fake');
  await expect(page.getByTestId('app-layout')).toBeVisible(); // boot is async (IndexedDB)
  await page.getByTestId('roll-scroll').evaluate((el) => {
    el.scrollTop = (108 - 72) * 16 - el.clientHeight / 2;
  });
});

test('chord-tone ghosts tint the chord tones under each chord and can be hidden', async ({
  page,
}) => {
  // Default progression C Am F G, one bar each: the first bar is C E G.
  const ghost = (start: number, pitch: number) =>
    page.locator(`[data-testid="roll-ghost"][data-start="${start}"][data-pitch="${pitch}"]`);
  await expect(ghost(0, 72)).toBeAttached(); // C5
  await expect(ghost(0, 76)).toBeAttached(); // E5
  await expect(ghost(0, 67)).toBeAttached(); // G4
  await expect(ghost(0, 74)).toHaveCount(0); // D5 is not in C
  await expect(ghost(0, 69)).toHaveCount(0); // A4 is not in C...
  await expect(ghost(1920, 69)).toBeAttached(); // ...but it is the root of the second bar (Am)

  await page.getByTestId('roll-ghosts').click();
  await expect(page.getByTestId('roll-ghost')).toHaveCount(0);
  await page.getByTestId('roll-ghosts').click();
  await expect(ghost(0, 72)).toBeAttached();
});

test('scale snap pulls new and moved notes into the key', async ({ page }) => {
  // Off: C#5 stays C#5.
  await click(page, 0.1, 73);
  expect(await notes(page)).toEqual([{ pitch: 73, start: 0, duration: 240 }]);

  await page.getByTestId('roll-scale-snap').click();
  await expect(page.getByTestId('roll-scale-snap')).toHaveAttribute('aria-pressed', 'true');
  await click(page, 2.1, 73); // C# → C (ties go down)
  await click(page, 3.1, 75); // D# → D
  expect(await notes(page)).toEqual([
    { pitch: 73, start: 0, duration: 240 },
    { pitch: 72, start: 960, duration: 240 },
    { pitch: 74, start: 1440, duration: 240 },
  ]);

  // Moving: drag the C up one row (to C#) and it lands back in key (C), so nothing changes.
  const body = await at(page, 2.1, 72);
  await page.mouse.move(body.x, body.y);
  await page.mouse.down();
  await page.mouse.move(body.x + 24, body.y - 16, { steps: 4 });
  await page.mouse.up();
  const moved = await notes(page);
  expect(moved.find((n) => n.start === 960 + 240)?.pitch).toBe(72);

  // ↑ with scale snap on is a scale degree: C5 → D5.
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Control+a');
  await page.getByTestId('roll-scroll').press('ArrowUp');
  const after = await notes(page);
  expect(after.map((n) => n.pitch).sort()).toEqual([74, 74, 76]); // C#5→D5, C5→D5, D5→E5
});

test('melody tools: step, reverse, invert, double, halve, fill, and one undo each', async ({
  page,
}) => {
  await click(page, 0, 72); // C5 beat 0 (240 ticks)
  await click(page, 1, 76); // E5 beat 1
  await click(page, 2, 74); // D5 beat 2
  const base = await notes(page);
  expect(base).toHaveLength(3);
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Control+a');
  const undo = () => page.evaluate(() => window.__ideaw?.store.getState().actions.undo());

  // Step up a scale degree.
  await page.getByTestId('tool-step-up').click();
  expect((await notes(page)).map((n) => n.pitch)).toEqual([74, 77, 76]);
  await undo();
  expect(await notes(page)).toEqual(base);

  // Reverse: the span is 0 – 2.5 beats, so the D (last) goes first.
  await page.getByTestId('tool-reverse').click();
  expect((await notes(page)).map((n) => [n.pitch, n.start])).toEqual([
    [72, 960],
    [76, 480],
    [74, 0],
  ]);
  await undo();

  // Invert around the first note (C5): E5 → G#4 … stays chromatic without scale snap.
  await page.getByTestId('tool-invert').click();
  expect((await notes(page)).map((n) => n.pitch)).toEqual([72, 68, 70]);
  await undo();

  // Double and halve the lengths.
  await page.getByTestId('tool-double').click();
  expect((await notes(page)).map((n) => n.duration)).toEqual([480, 480, 480]);
  await page.getByTestId('tool-halve').click();
  expect((await notes(page)).map((n) => n.duration)).toEqual([240, 240, 240]);
  await undo();
  await undo();

  // Fill: the motif spans 2.5 beats, rounded up to a 3-beat unit; copies at +3, +6, +9, +12 beats are whole,
  // the one at +15 beats keeps only its first note (the others start past the 16-beat loop).
  await page.getByTestId('tool-fill').click();
  const filled = await notes(page);
  expect(filled).toHaveLength(3 + 4 * 3 + 1);
  await undo();
  expect(await notes(page)).toEqual(base);

  // Tools are disabled without a selection.
  await page.getByTestId('roll-scroll').focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tool-reverse')).toBeDisabled();
});

test('draw mode paints notes along a drag as one undo step; length presets set the note length', async ({
  page,
}) => {
  await page.getByTestId('roll-draw').click();
  const a = await at(page, 0.1, 72);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y, { steps: 4 });
  await page.mouse.move(a.x + 100, a.y - 16, { steps: 6 });
  await page.mouse.up();
  const painted = await notes(page);
  expect(painted.map((n) => n.start)).toEqual([0, 240, 480, 720, 960]); // one per 1/8 step
  expect(painted.every((n) => n.duration === 240)).toBe(true);
  await page.evaluate(() => window.__ideaw?.store.getState().actions.undo());
  expect(await notes(page)).toEqual([]);

  // A quarter-note length preset: painting steps by quarters.
  await page.getByTestId('roll-length').selectOption('4');
  const b = await at(page, 0.1, 72);
  await page.mouse.move(b.x, b.y);
  await page.mouse.down();
  await page.mouse.move(b.x + 100, b.y, { steps: 8 });
  await page.mouse.up();
  const quarters = await notes(page);
  expect(quarters.map((n) => [n.start, n.duration])).toEqual([
    [0, 480],
    [480, 480],
    [960, 480],
  ]);
});
