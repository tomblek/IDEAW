// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultSketch, type Sketch } from '@/model';
import { createAutosave, type SketchStore } from './autosave';

/** A minimal store: `set` replaces the sketch and notifies subscribers, like zustand's subscribeWithSelector. */
function fakeStore(initial: Sketch) {
  let sketch = initial;
  const listeners = new Set<(s: Sketch) => void>();
  const store: SketchStore = {
    getState: () => ({ sketch }),
    subscribe: (_sel, listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    store,
    set(next: Sketch) {
      sketch = next;
      for (const l of listeners) l(next);
    },
  };
}

describe('autosave', () => {
  const book = {
    save: vi.fn(async (_s: Sketch) => {}),
    setLastOpened: vi.fn(async (_id: string) => {}),
  };
  beforeEach(() => {
    vi.useFakeTimers();
    book.save.mockClear();
    book.setLastOpened.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('writes once, 500 ms after the last of several changes', async () => {
    const base = createDefaultSketch();
    const { store, set } = fakeStore(base);
    const auto = createAutosave(store, book);
    set({ ...base, bpm: 101 });
    await vi.advanceTimersByTimeAsync(300);
    set({ ...base, bpm: 102 });
    await vi.advanceTimersByTimeAsync(400);
    expect(book.save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(150);
    expect(book.save).toHaveBeenCalledTimes(1);
    expect(book.save.mock.calls[0]?.[0].bpm).toBe(102);
    expect(book.setLastOpened).toHaveBeenCalledWith(base.id);
    auto.stop();
  });

  it('flush writes a pending change at once, and nothing when there is none', async () => {
    const base = createDefaultSketch();
    const { store, set } = fakeStore(base);
    const auto = createAutosave(store, book);
    await auto.flush();
    expect(book.save).not.toHaveBeenCalled();
    set({ ...base, bpm: 90 });
    await auto.flush();
    expect(book.save).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(book.save).toHaveBeenCalledTimes(1);
    auto.stop();
  });

  it('flushes when the tab is hidden and when the page is closed', async () => {
    const base = createDefaultSketch();
    const { store, set } = fakeStore(base);
    const auto = createAutosave(store, book);
    set({ ...base, bpm: 91 });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(book.save).toHaveBeenCalledTimes(1);
    set({ ...base, bpm: 92 });
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(0);
    expect(book.save).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    auto.stop();
  });

  it('leaves a synchronous copy in localStorage when the page is closing, and removes it once stored', async () => {
    localStorage.clear();
    const base = createDefaultSketch();
    const { store, set } = fakeStore(base);
    const auto = createAutosave(store, book);
    set({ ...base, bpm: 88 });
    window.dispatchEvent(new Event('pagehide'));
    expect(JSON.parse(localStorage.getItem('ideaw:pending-sketch') ?? '{}').bpm).toBe(88);
    await auto.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(localStorage.getItem('ideaw:pending-sketch')).toBeNull();
    auto.stop();
  });

  it('keeps going after a failed write', async () => {
    const base = createDefaultSketch();
    const { store, set } = fakeStore(base);
    book.save.mockRejectedValueOnce(new Error('quota'));
    const auto = createAutosave(store, book);
    set({ ...base, bpm: 93 });
    await auto.flush();
    set({ ...base, bpm: 94 });
    await auto.flush();
    expect(book.save).toHaveBeenCalledTimes(2);
    auto.stop();
  });

  it('stop flushes a pending change and stops listening', async () => {
    const base = createDefaultSketch();
    const { store, set } = fakeStore(base);
    const auto = createAutosave(store, book);
    set({ ...base, bpm: 95 });
    auto.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(book.save).toHaveBeenCalledTimes(1);
    set({ ...base, bpm: 96 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(book.save).toHaveBeenCalledTimes(1);
  });
});
