import { createContext } from 'react';
import type { AudioEngine } from '@/engine';

export const EngineContext = createContext<AudioEngine | null>(null);
