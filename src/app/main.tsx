import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { type AudioEngine, createFakeEngine, createToneEngine } from '@/engine';
import { createInput } from '@/input';
import { readSharedSketch } from '@/io';
import { bootSketchbook } from '@/persistence';
import { useApp } from '@/store';
import { EngineProvider } from '@/ui/common';
import { SketchbookProvider } from '@/ui/sketchbook';
import '@/ui/common/theme.css';
import { App } from './App';
import { registerOfflineShell } from './pwa';
import { wireEngineToStore } from './wiring';

declare global {
  interface Window {
    /** Only set with `?engine=fake`, so e2e tests can assert on the engine and the store. */
    __ideaw?: { engine: ReturnType<typeof createFakeEngine>; store: typeof useApp };
  }
}

const useFake = new URLSearchParams(location.search).get('engine') === 'fake';
const engine: AudioEngine = useFake ? createFakeEngine() : createToneEngine();

// Open the last sketch (importing the M0 localStorage one once) and start autosave, before the first render.
// A share link (`#s=…`) opens as a new copy; the hash is then cleared so a reload doesn't add it again.
const shared = await readSharedSketch(location.hash);
if (shared) history.replaceState(null, '', location.pathname + location.search);
const { service } = await bootSketchbook(useApp, shared ?? undefined);
registerOfflineShell();
wireEngineToStore(engine, useApp);
// Live input: computer keyboard and Web MIDI play the selected track; R records into it (stream G).
const input = createInput({ store: useApp, engine });

if (useFake)
  window.__ideaw = { engine: engine as ReturnType<typeof createFakeEngine>, store: useApp };

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
// Sync render: effects (shortcut listeners) are installed before the first paint, so an early key press isn't lost.
flushSync(() =>
  createRoot(root).render(
    <StrictMode>
      <EngineProvider engine={engine}>
        <SketchbookProvider value={service}>
          <App record={input} />
        </SketchbookProvider>
      </EngineProvider>
    </StrictMode>,
  ),
);
