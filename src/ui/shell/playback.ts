import type { AudioEngine } from '@/ui/common';

/**
 * Play/stop for the button and for Space. The first Play click is the user gesture that
 * unlocks the AudioContext (docs/PLAN.md § Risks), so `unlock()` is always called first.
 */
export async function togglePlayback(engine: AudioEngine): Promise<void> {
  if (engine.getState() === 'playing') {
    engine.stop();
    return;
  }
  await engine.unlock();
  engine.play();
}
