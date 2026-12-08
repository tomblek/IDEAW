import { describe, expect, it } from 'vitest';
import { getRollGrid, useRoll } from './viewState';

describe('getRollGrid', () => {
  it('is the current snap step in ticks, so recording quantizes to the roll', () => {
    useRoll.getState().setSnap('q');
    expect(getRollGrid()).toBe(480);
    useRoll.getState().setSnap('e');
    expect(getRollGrid()).toBe(240);
    useRoll.getState().setSnap('s');
    expect(getRollGrid()).toBe(120);
    useRoll.getState().setSnap('et');
    expect(getRollGrid()).toBe(160);
  });
});
