import type { ReactNode } from 'react';
import type { AudioEngine } from '@/engine';
import { EngineContext } from './EngineContext';

export function EngineProvider({ engine, children }: { engine: AudioEngine; children: ReactNode }) {
  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>;
}
