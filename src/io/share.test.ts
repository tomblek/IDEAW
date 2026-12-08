import { describe, expect, it } from 'vitest';
import { createDefaultSketch } from '@/model';
import { readSharedSketch, shareUrl } from './share';

describe('share link', () => {
  it('round-trips a sketch through the URL, with a new id', async () => {
    const sketch = createDefaultSketch();
    const url = await shareUrl(sketch, 'https://example.test/IDEAW/?x=1#old=1');
    expect(url.startsWith('https://example.test/IDEAW/?x=1#s=')).toBe(true);
    const copy = await readSharedSketch(new URL(url).hash);
    expect(copy).not.toBeNull();
    expect(copy?.id).not.toBe(sketch.id);
    expect(copy?.name).toBe(sketch.name);
    expect(copy?.tracks).toEqual(sketch.tracks);
    expect(copy?.key).toEqual(sketch.key);
  });

  it('returns null without a share parameter', async () => {
    expect(await readSharedSketch('')).toBeNull();
    expect(await readSharedSketch('#other=1')).toBeNull();
  });

  it('returns null for a damaged link', async () => {
    expect(await readSharedSketch('#s=not-a-real-payload!!')).toBeNull();
  });
});
