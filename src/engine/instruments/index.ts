import type { InstrumentId } from '@/model';
import { PRESETS } from './presets';
import type { Instrument, InstrumentOptions } from './types';

export type { Instrument, InstrumentOptions } from './types';

export function createInstrument(
  id: InstrumentId,
  options: InstrumentOptions = { polyphonic: true },
): Instrument {
  return PRESETS[id](options);
}
