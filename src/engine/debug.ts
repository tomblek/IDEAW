// `?debug=engine`: a small DOM panel to audition each preset and a test pattern, independent of
// the app (own instruments → own limiter → output). It is a dev tool: plain DOM, no React, and
// it never touches the transport, so it cannot disturb a running sketch.
import * as Tone from 'tone';
import { INSTRUMENT_IDS, type InstrumentId } from '@/model';
import { createInstrument, type Instrument } from './instruments';

const PANEL_ID = 'ideaw-engine-debug';
const CHORD = [60, 64, 67, 72];
/** C Am F G, one chord per bar of 4/4 at the pattern tempo. */
const PATTERN: number[][] = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
];

export function mountEngineDebug(): void {
  if (document.getElementById(PANEL_ID)) return;
  const panel = document.createElement('div');
  panel.id = PANEL_ID;
  Object.assign(panel.style, {
    position: 'fixed',
    right: '12px',
    bottom: '12px',
    zIndex: '99999',
    padding: '10px 12px',
    background: '#111c',
    color: '#eee',
    font: '12px/1.4 system-ui, sans-serif',
    border: '1px solid #555',
    borderRadius: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    maxWidth: '260px',
  });
  const title = document.createElement('strong');
  title.textContent = 'Engine debug';
  const peak = document.createElement('span');
  peak.textContent = 'peak: –';
  panel.append(title);

  let limiter: Tone.Limiter | null = null;
  let meter: Tone.Meter | null = null;
  const live = new Map<string, Instrument>();

  async function ready() {
    await Tone.start();
    if (!limiter) {
      limiter = new Tone.Limiter(-2).toDestination();
      meter = new Tone.Meter({ smoothing: 0.8 });
      limiter.connect(meter);
      setInterval(() => {
        const v = meter?.getValue();
        if (typeof v === 'number') peak.textContent = `level: ${v.toFixed(1)} dB`;
      }, 100);
    }
    return limiter;
  }

  async function instrumentFor(id: InstrumentId, polyphonic: boolean) {
    const out = await ready();
    const key = `${id}:${polyphonic}`;
    let inst = live.get(key);
    if (!inst) {
      inst = createInstrument(id, { polyphonic });
      inst.output.connect(out);
      live.set(key, inst);
    }
    return inst;
  }

  const button = (label: string, onClick: () => void | Promise<void>) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => void onClick();
    return b;
  };

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
  for (const id of INSTRUMENT_IDS) {
    row.append(
      button(id, async () => {
        const mono = id === 'lead' || id === 'bass';
        const inst = await instrumentFor(id, !mono);
        const now = Tone.now();
        const notes = mono ? [id === 'bass' ? 36 : 72] : CHORD;
        for (const m of notes) {
          inst.noteOn(m, now, 0.8);
          inst.noteOff(m, now + 1.2);
        }
      }),
    );
  }
  panel.append(row);

  panel.append(
    button('Test pattern: C Am F G on every preset', async () => {
      const bpm = 100;
      const beat = 60 / bpm;
      const t0 = Tone.now() + 0.1;
      let t = t0;
      for (const id of INSTRUMENT_IDS) {
        const inst = await instrumentFor(id, true);
        for (const chord of PATTERN) {
          const len = 4 * beat;
          for (const m of chord) {
            inst.noteOn(m, t, 0.8);
            inst.noteOff(m, t + len - 0.02);
          }
          t += len;
        }
      }
    }),
    button('Silence', () => {
      for (const inst of live.values()) inst.releaseAll(Tone.now());
    }),
    peak,
  );
  document.body.append(panel);
}
