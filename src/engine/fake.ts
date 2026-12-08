import type { Id, Midi, Sketch, Tick } from '@/model';
import type { EngineState, FakeEngine } from './types';

/**
 * Silent engine for unit and e2e tests (`?engine=fake`). It records every call in `calls`
 * and follows the same state machine as the real one: locked → stopped → playing.
 */
export function createFakeEngine(): FakeEngine {
  const calls: FakeEngine['calls'] = [];
  const listeners = new Set<(s: EngineState) => void>();
  let state: EngineState = 'locked';
  const record = (name: string, ...args: unknown[]) => void calls.push([name, args]);
  const setState = (s: EngineState) => {
    if (s === state) return;
    state = s;
    for (const cb of [...listeners]) cb(s);
  };

  return {
    calls,
    async unlock() {
      record('unlock');
      if (state === 'locked') setState('stopped');
    },
    setSketch(sketch: Sketch) {
      record('setSketch', sketch);
    },
    play() {
      record('play');
      if (state === 'stopped') setState('playing');
    },
    stop() {
      record('stop');
      if (state === 'playing') setState('stopped');
    },
    getState: () => state,
    onStateChange(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    getPositionTicks: (): Tick => 0,
    setMetronome(on: boolean) {
      record('setMetronome', on);
    },
    previewNote(trackId: Id, pitch: Midi, duration?: Tick) {
      record('previewNote', trackId, pitch, duration);
    },
    startNote(trackId: Id, pitch: Midi, velocity: number) {
      record('startNote', trackId, pitch, velocity);
    },
    stopNote(trackId: Id, pitch: Midi) {
      record('stopNote', trackId, pitch);
    },
    async renderOffline() {
      record('renderOffline');
      throw new Error('The fake engine cannot render audio');
    },
    dispose() {
      record('dispose');
      listeners.clear();
    },
  };
}
