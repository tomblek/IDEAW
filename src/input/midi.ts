// Web MIDI input (Chrome and Edge; elsewhere `supported` is false and the UI hides the picker).
// Access is requested lazily, from a click, so opening the app never triggers a permission prompt.
import { type MidiNoteMessage, parseMidiMessage } from './midiMessage';

export interface MidiDevice {
  id: string;
  name: string;
}

// The slice of the Web MIDI API we use, so tests can pass a fake.
export interface MidiInputLike {
  id: string;
  name?: string | null;
  state?: string;
  onmidimessage: ((e: { data?: Uint8Array | null }) => void) | null;
}
export interface MidiAccessLike {
  inputs: { values(): Iterable<MidiInputLike> };
  onstatechange: (() => void) | null;
}
export type RequestMidiAccess = () => Promise<MidiAccessLike>;

/** The browser's `requestMIDIAccess`, or null where Web MIDI doesn't exist. */
export function browserMidiRequest(): RequestMidiAccess | null {
  if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function')
    return null;
  return () => navigator.requestMIDIAccess() as unknown as Promise<MidiAccessLike>;
}

export interface MidiInput {
  /** Ask for access (once) and list the devices. Resolves false when refused or unsupported. */
  enable(): Promise<boolean>;
  devices(): MidiDevice[];
  /** Listen to one device (null = none). */
  select(id: string | null): void;
  dispose(): void;
}

export function createMidiInput(
  request: RequestMidiAccess | null,
  handlers: { onMessage(m: MidiNoteMessage): void; onDevicesChanged(): void },
): MidiInput {
  let access: MidiAccessLike | null = null;
  let pending: Promise<boolean> | null = null;
  let selected: string | null = null;

  const inputs = () =>
    access ? [...access.inputs.values()].filter((i) => i.state !== 'disconnected') : [];
  const attach = () => {
    for (const input of inputs()) {
      input.onmidimessage =
        input.id === selected
          ? (e) => {
              const m = parseMidiMessage(e.data);
              if (m) handlers.onMessage(m);
            }
          : null;
    }
  };

  return {
    enable() {
      if (!request) return Promise.resolve(false);
      pending ??= request().then(
        (a) => {
          access = a;
          a.onstatechange = () => {
            attach();
            handlers.onDevicesChanged();
          };
          handlers.onDevicesChanged();
          return true;
        },
        () => {
          pending = null; // refused: allow another try from the next click
          return false;
        },
      );
      return pending;
    },
    devices: () => inputs().map((i) => ({ id: i.id, name: i.name?.trim() || 'MIDI device' })),
    select(id) {
      selected = id;
      attach();
    },
    dispose() {
      selected = null;
      attach();
      if (access) access.onstatechange = null;
    },
  };
}
