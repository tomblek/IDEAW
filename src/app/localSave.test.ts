// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSketch } from '@/model';
import { createAppStore } from '@/store';
import { LOCAL_KEY, loadLocalSketch, startLocalSave } from './localSave';

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

describe('local save', () => {
  it('returns null when nothing is saved or the data is garbage', () => {
    expect(loadLocalSketch()).toBeNull();
    localStorage.setItem(LOCAL_KEY, '{not json');
    expect(loadLocalSketch()).toBeNull();
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ schemaVersion: 99 }));
    expect(loadLocalSketch()).toBeNull();
  });
  it('saves after a debounce and restores the same sketch', () => {
    vi.useFakeTimers();
    const store = createAppStore(createDefaultSketch());
    const stop = startLocalSave(store);
    store.getState().actions.setChordText(store.getState().sketch.tracks[0]?.id ?? '', 'Dm7 G7');
    expect(localStorage.getItem(LOCAL_KEY)).toBeNull();
    vi.advanceTimersByTime(400);
    expect(loadLocalSketch()).toEqual(store.getState().sketch);
    stop();
  });
  it('flushes a pending save when stopped', () => {
    vi.useFakeTimers();
    const store = createAppStore(createDefaultSketch());
    const stop = startLocalSave(store);
    store.getState().actions.setSketchProps({ bpm: 133 });
    stop();
    expect(loadLocalSketch()?.bpm).toBe(133);
  });
});
