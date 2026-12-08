import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeEngine } from '@/engine';
import { createDefaultSketch, GRID, PPQ } from '@/model';
import { createAppStore } from '@/store';
import { createInput, type InputController } from './controller';
import type { MidiAccessLike, MidiInputLike } from './midi';

function setup(
  opts: { requestMidi?: () => Promise<MidiAccessLike>; getMetronome?: () => boolean } = {},
) {
  const store = createAppStore(createDefaultSketch());
  const engine = createFakeEngine();
  let pos = 0;
  engine.getPositionTicks = () => pos;
  const target = new EventTarget();
  const input = createInput({
    store,
    engine,
    target: target as unknown as Window,
    requestMidi: opts.requestMidi ?? null,
    getMetronome: opts.getMetronome,
  });
  const key = (type: 'keydown' | 'keyup', code: string, extra: Record<string, unknown> = {}) => {
    const e = Object.assign(new Event(type, { cancelable: true }), { code, ...extra });
    target.dispatchEvent(e);
    return e;
  };
  const melody = () => {
    const t = store.getState().sketch.tracks.find((x) => x.kind === 'notes');
    if (t?.kind !== 'notes') throw new Error('no note track');
    return t;
  };
  return {
    store,
    engine,
    input,
    key,
    melody,
    at: (t: number) => {
      pos = t;
    },
  };
}

const calls = (e: ReturnType<typeof createFakeEngine>, name: string) =>
  e.calls.filter(([n]) => n === name);

describe('live input', () => {
  let ctx: ReturnType<typeof setup>;
  let input: InputController;
  beforeEach(() => {
    vi.useFakeTimers();
    ctx = setup();
    input = ctx.input;
  });
  afterEach(() => {
    input.dispose();
    vi.useRealTimers();
  });

  it('targets the selected note track, or the first note track when a chord track is selected', () => {
    const [chords, melody] = ctx.store.getState().sketch.tracks;
    ctx.store.getState().actions.selectTrack(chords?.id ?? '');
    expect(input.getSnapshot().targetTrackId).toBe(melody?.id);
  });

  describe('keys mode', () => {
    it('does nothing while keys mode is off', () => {
      const e = ctx.key('keydown', 'KeyA');
      expect(e.defaultPrevented).toBe(false);
      expect(calls(ctx.engine, 'startNote')).toHaveLength(0);
    });
    it('plays notes on the target track and releases them on key up', () => {
      input.toggleKeysMode();
      const e = ctx.key('keydown', 'KeyA');
      expect(e.defaultPrevented).toBe(true);
      ctx.key('keydown', 'KeyA', { repeat: true }); // auto-repeat must not retrigger
      ctx.key('keyup', 'KeyA');
      expect(calls(ctx.engine, 'startNote').map(([, a]) => [a[1], a[2]])).toEqual([[60, 100]]);
      expect(calls(ctx.engine, 'stopNote').map(([, a]) => a[1])).toEqual([60]);
    });
    it('Z and X move the octave, and a key held across the change still ends its own note', () => {
      input.toggleKeysMode();
      ctx.key('keydown', 'KeyA');
      ctx.key('keydown', 'KeyX');
      expect(input.getSnapshot().octave).toBe(5);
      ctx.key('keyup', 'KeyA');
      expect(calls(ctx.engine, 'stopNote').map(([, a]) => a[1])).toEqual([60]);
      ctx.key('keydown', 'KeyA');
      expect(calls(ctx.engine, 'startNote').at(-1)?.[1][1]).toBe(72);
    });
    it('leaves modified keys alone so shortcuts still work', () => {
      input.toggleKeysMode();
      expect(ctx.key('keydown', 'KeyK', { shiftKey: true }).defaultPrevented).toBe(false);
      expect(ctx.key('keydown', 'KeyA', { ctrlKey: true }).defaultPrevented).toBe(false);
      expect(calls(ctx.engine, 'startNote')).toHaveLength(0);
    });
    it('releases held notes when keys mode is switched off', () => {
      input.toggleKeysMode();
      ctx.key('keydown', 'KeyD');
      input.toggleKeysMode();
      expect(calls(ctx.engine, 'stopNote')).toHaveLength(1);
    });
  });

  describe('recording', () => {
    const startTake = async () => {
      input.toggleKeysMode();
      input.toggleArm();
      await ctx.engine.unlock();
      ctx.engine.play();
    };

    it('arms, counts in for one bar with the click on, then records', async () => {
      await startTake();
      expect(input.getSnapshot().status).toBe('countin');
      expect(calls(ctx.engine, 'setMetronome').at(-1)?.[1]).toEqual([true]);
      vi.advanceTimersByTime((4 * 60_000) / 100 - 1); // 100 BPM, 4/4
      expect(input.getSnapshot().status).toBe('countin');
      vi.advanceTimersByTime(1);
      expect(input.getSnapshot().status).toBe('recording');
      expect(calls(ctx.engine, 'setMetronome').at(-1)?.[1]).toEqual([false]);
    });

    it('restores the click to what it was (on) when the count-in ends', async () => {
      const c = setup({ getMetronome: () => true });
      c.input.toggleKeysMode();
      c.input.toggleArm();
      await c.engine.unlock();
      c.engine.play();
      vi.advanceTimersByTime((4 * 60_000) / 100);
      expect(c.input.getSnapshot().status).toBe('recording');
      expect(calls(c.engine, 'setMetronome').at(-1)?.[1]).toEqual([true]);
    });

    it('restores the click when the take is stopped during the count-in', async () => {
      const c = setup({ getMetronome: () => true });
      c.input.toggleKeysMode();
      c.input.toggleArm();
      await c.engine.unlock();
      c.engine.play();
      c.input.toggleArm();
      expect(calls(c.engine, 'setMetronome').at(-1)?.[1]).toEqual([true]);
    });

    it('ignores notes played during the count-in', async () => {
      await startTake();
      ctx.key('keydown', 'KeyA');
      ctx.key('keyup', 'KeyA');
      vi.advanceTimersByTime(10_000);
      ctx.engine.stop();
      expect(ctx.melody().notes).toHaveLength(0);
    });

    it('commits a quantized take as ONE undo step when playback stops', async () => {
      await startTake();
      vi.advanceTimersByTime(10_000);
      const before = ctx.store.getState().sketch.tracks;
      ctx.at(250);
      ctx.key('keydown', 'KeyA');
      ctx.at(730);
      ctx.key('keyup', 'KeyA');
      ctx.at(960);
      ctx.key('keydown', 'KeyD');
      ctx.at(1440);
      ctx.key('keyup', 'KeyD');
      expect(ctx.melody().notes).toHaveLength(0); // nothing lands until the take ends
      ctx.engine.stop();
      expect(input.getSnapshot().status).toBe('idle');
      expect(ctx.melody().notes.map((n) => [n.pitch, n.start, n.duration])).toEqual([
        [60, GRID.e, 480],
        [64, 960, 480],
      ]);
      ctx.store.getState().actions.undo();
      expect(ctx.store.getState().sketch.tracks).toEqual(before);
    });

    it('overdub: a second take adds to the first and replaces identical onsets', async () => {
      const take = (pitch: 'KeyA' | 'KeyD', start: number) => {
        ctx.at(start);
        ctx.key('keydown', pitch);
        ctx.at(start + 480);
        ctx.key('keyup', pitch);
      };
      await startTake();
      vi.advanceTimersByTime(10_000);
      take('KeyA', 0);
      ctx.engine.stop();
      input.toggleArm();
      await ctx.engine.unlock();
      ctx.engine.play();
      vi.advanceTimersByTime(10_000);
      take('KeyA', 0);
      take('KeyD', PPQ);
      input.toggleArm(); // disarm while playing keeps the take
      expect(ctx.melody().notes.map((n) => [n.pitch, n.start])).toEqual([
        [60, 0],
        [64, PPQ],
      ]);
      ctx.store.getState().actions.undo();
      expect(ctx.melody().notes.map((n) => n.pitch)).toEqual([60]);
    });

    it('starts the count-in at once when armed while already playing', async () => {
      await ctx.engine.unlock();
      ctx.engine.play();
      input.toggleArm();
      expect(input.getSnapshot().status).toBe('countin');
    });

    it('arming then disarming without playing changes nothing', () => {
      input.toggleArm();
      expect(input.getSnapshot().status).toBe('armed');
      input.toggleArm();
      expect(input.getSnapshot().status).toBe('idle');
      expect(ctx.engine.calls.filter(([n]) => n === 'setMetronome')).toHaveLength(0);
    });
  });
});

describe('Web MIDI', () => {
  const device = (id: string): MidiInputLike => ({
    id,
    name: `Dev ${id}`,
    state: 'connected',
    onmidimessage: null,
  });

  it('is unsupported without Web MIDI, and lists and listens to the chosen device once enabled', async () => {
    const dev = device('d1');
    const access: MidiAccessLike = {
      inputs: { values: () => [dev, device('d2')] },
      onstatechange: null,
    };
    const ctx = setup({ requestMidi: async () => access });
    expect(ctx.input.getSnapshot().midiSupported).toBe(true);
    expect(dev.onmidimessage).toBeNull(); // no access until asked
    await ctx.input.enableMidi();
    expect(ctx.input.getSnapshot().midiDevices.map((d) => d.name)).toEqual(['Dev d1', 'Dev d2']);
    ctx.input.selectMidiDevice('d1');
    dev.onmidimessage?.({ data: new Uint8Array([0x90, 67, 80]) });
    dev.onmidimessage?.({ data: new Uint8Array([0x80, 67, 0]) });
    expect(calls(ctx.engine, 'startNote').map(([, a]) => [a[1], a[2]])).toEqual([[67, 80]]);
    expect(calls(ctx.engine, 'stopNote').map(([, a]) => a[1])).toEqual([67]);
    ctx.input.dispose();
  });

  it('reports unsupported when there is no Web MIDI', () => {
    const ctx = setup();
    expect(ctx.input.getSnapshot().midiSupported).toBe(false);
    ctx.input.dispose();
  });

  it('drops a device that is unplugged', async () => {
    let list = [device('d1')];
    const access: MidiAccessLike = { inputs: { values: () => list }, onstatechange: null };
    const ctx = setup({ requestMidi: async () => access });
    await ctx.input.enableMidi();
    ctx.input.selectMidiDevice('d1');
    list = [];
    access.onstatechange?.();
    expect(ctx.input.getSnapshot()).toMatchObject({ midiDevices: [], midiDeviceId: null });
    ctx.input.dispose();
  });
});
