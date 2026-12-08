export { BASS_STYLES, type BassStyle, generateBass, loopNotes } from './bass';
export { generateIdea, generateMotif, type Idea, type IdeaInput, type MotifInput } from './idea';
export { parseProgression, placeholders } from './parser';
export { renderChordTrack } from './render';
export { pitchClassName, pitchName, scalePitchClasses } from './scales';
export { diatonicTriads, suggestNext } from './suggest';
export type { ChordEvent, ParseError, Progression } from './types';
export { voiceProgression } from './voicing';
