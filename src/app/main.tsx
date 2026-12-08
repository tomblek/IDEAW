import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { type AudioEngine, createFakeEngine, createToneEngine } from '@/engine';
import { createInput } from '@/input';
import { useApp } from '@/store';
import { EngineProvider } from '@/ui/common';
import '@/ui/common/theme.css';
import { App } from './App';
import { loadLocalSketch, startLocalSave } from './localSave';
import { wireEngineToStore } from './wiring';

declare global {
  interface Window {
    /** Only set with `?engine=fake`, so e2e tests can assert on the engine and the store. */
    __ideaw?: { engine: ReturnType<typeof createFakeEngine>; store: typeof useApp };
  }
}

const useFake = new URLSearchParams(location.search).get('engine') === 'fake';
const engine: AudioEngine = useFake ? createFakeEngine() : createToneEngine();

const saved = loadLocalSketch();
if (saved) useApp.getState().actions.loadSketch(saved);
wireEngineToStore(engine, useApp);
startLocalSave(useApp);
// Live input: computer keyboard and Web MIDI play the selected track; R records into it (stream G).
const input = createInput({ store: useApp, engine });

if (useFake)
  window.__ideaw = { engine: engine as ReturnType<typeof createFakeEngine>, store: useApp };

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <EngineProvider engine={engine}>
      <App record={input} />
    </EngineProvider>
  </StrictMode>,
);
