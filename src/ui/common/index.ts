// UI features get engine types from here, never from `@/engine` (docs/ARCHITECTURE.md §3).
export type { AudioEngine, EngineState } from '@/engine';
export { Button } from './Button';
export { EngineProvider } from './EngineProvider';
export { focusTarget, registerFocusTarget } from './focusRegistry';
export { useEngine, useEngineState } from './useEngine';
