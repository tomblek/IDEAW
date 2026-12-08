import { useContext, useSyncExternalStore } from 'react';
import type { AudioEngine, EngineState } from '@/engine';
import { EngineContext } from './EngineContext';

/** The only way UI code reaches the audio engine (docs/ARCHITECTURE.md §1). */
export function useEngine(): AudioEngine {
  const engine = useContext(EngineContext);
  if (!engine) throw new Error('useEngine() needs an <EngineProvider>');
  return engine;
}

export function useEngineState(): EngineState {
  const engine = useEngine();
  return useSyncExternalStore(
    (notify) => engine.onStateChange(() => notify()),
    () => engine.getState(),
  );
}
