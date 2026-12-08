import { useSyncExternalStore } from 'react';
import { Button, Select, Toggle, useShortcut } from '@/ui/common';
import styles from './RecordButton.module.css';

/**
 * What the button needs from the live-input controller (`src/input`), written out here because UI features
 * may not import `input/` (docs/ARCHITECTURE.md §3). `app/` passes the real controller; it fits structurally.
 */
export interface RecordSource {
  subscribe(listener: () => void): () => void;
  getSnapshot(): {
    status: 'idle' | 'armed' | 'countin' | 'recording';
    keysMode: boolean;
    octave: number;
    midiSupported: boolean;
    midiEnabled: boolean;
    midiDevices: Array<{ id: string; name: string }>;
    midiDeviceId: string | null;
    targetTrackId: string | null;
  };
  toggleArm(): void;
  toggleKeysMode(): void;
  enableMidi(): Promise<boolean>;
  selectMidiDevice(id: string | null): void;
}

const LABEL = { idle: 'Rec', armed: 'Armed', countin: 'Count-in', recording: 'Rec' } as const;
const NONE = '';

/** Arm/disarm recording (R), the keys-mode toggle (⇧K) and the MIDI input picker. */
export function RecordButton({ source }: { source: RecordSource }) {
  const s = useSyncExternalStore(source.subscribe, source.getSnapshot);
  useShortcut('r', () => source.toggleArm());
  useShortcut('shift+k', () => source.toggleKeysMode());

  const hot = s.status !== 'idle';
  const noTrack = s.targetTrackId === null;
  return (
    <div className={styles.root} data-testid="record" data-status={s.status}>
      <Button
        className={`${styles.rec} ${hot ? styles.hot : ''} ${s.status === 'recording' ? styles.live : ''}`}
        pressed={hot}
        disabled={noTrack}
        aria-label="Record"
        title={
          noTrack
            ? 'Add a note track to record into'
            : 'Arm recording (R): play to start a one-bar count-in'
        }
        data-testid="record-button"
        onClick={() => source.toggleArm()}
      >
        <span className={styles.dot} aria-hidden="true" />
        {LABEL[s.status]}
      </Button>
      <Toggle
        pressed={s.keysMode}
        onChange={() => source.toggleKeysMode()}
        label={`Computer keyboard as piano (⇧K)${s.keysMode ? `: A–K play, Z/X octave (now ${s.octave})` : ''}`}
        testId="keys-mode"
      >
        Keys{s.keysMode ? ` ${s.octave}` : ''}
      </Toggle>
      {s.midiSupported && (
        // The permission prompt appears on the first click, never on page load.
        <span onPointerDownCapture={() => void source.enableMidi()} className={styles.midi}>
          <Select
            label="MIDI input"
            compact
            testId="midi-input"
            value={s.midiDeviceId ?? NONE}
            options={[
              { value: NONE, label: s.midiEnabled ? 'MIDI off' : 'MIDI in…' },
              ...s.midiDevices.map((d) => ({ value: d.id, label: d.name })),
            ]}
            onChange={(id) => source.selectMidiDevice(id === NONE ? null : id)}
          />
        </span>
      )}
    </div>
  );
}
