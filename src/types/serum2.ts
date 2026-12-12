export type OscillatorMode =
  | 'Wavetable'
  | 'Multisample'
  | 'Sample'
  | 'Granular'
  | 'Spectral';

export type WaveformPreset =
  | 'sine'
  | 'triangle'
  | 'saw'
  | 'square'
  | 'pulse'
  | 'fm_complex'
  | 'reese'
  | 'formant'
  | 'harmonic_bell'
  | 'noise_grit';

export interface SerumOscillator {
  id: 'A' | 'B' | 'C';
  enabled: boolean;
  mode: OscillatorMode;
  sourceName: string;
  wtPosition: number; // 0-100%
  octave: number; // -4 to +4
  semitone: number; // -12 to +12
  fine: number; // -100 to +100
  unisonVoices: number; // 1-16
  detune: number; // 0-100%
  blend: number; // 0-100%
  level: number; // 0-100%
  pan: number; // -100 to +100
  warpMode: string;
  warpAmount: number; // 0-100%
  waveformPreset: WaveformPreset;
}

export interface SubOscillator {
  enabled: boolean;
  shape: 'Sine' | 'Triangle' | 'Saw' | 'Square' | 'Pulse 25%' | 'Rounded Square';
  octave: number; // -4 to +2
  level: number; // 0-100%
  pan: number; // -100 to +100
  directOut: boolean;
}

export interface NoiseOscillator {
  enabled: boolean;
  sampleType: string;
  pitch: number; // 0-100%
  level: number; // 0-100%
  pan: number; // -100 to +100
  oneShot: boolean;
  keyTrack: boolean;
}

export interface SerumFilter {
  id: 1 | 2;
  enabled: boolean;
  type: string;
  cutoffHz: number; // 20-20000
  resonance: number; // 0-100%
  drive: number; // 0-100%
  fat: number; // 0-100%
  mix: number; // 0-100%
  keyTrack: boolean;
  oscRouting: string[]; // e.g., ["A", "B", "Sub"]
}

export interface SerumEnvelope {
  id: 'Env 1' | 'Env 2' | 'Env 3';
  role: string;
  attackMs: number;
  holdMs: number;
  decayMs: number;
  sustainPct: number;
  releaseMs: number;
  attackCurve: number; // -100 to 100
  decayCurve: number; // -100 to 100
}

export interface LfoPoint {
  x: number; // 0-100
  y: number; // 0-100 (0 = bottom, 100 = top)
}

export interface SerumLfo {
  id: 'LFO 1' | 'LFO 2' | 'LFO 3' | 'LFO 4';
  shape: string;
  rate: string;
  mode: 'Trigger' | 'Envelope' | 'Off (Free)';
  targetSummary: string;
  points: LfoPoint[];
}

export interface ModMatrixEntry {
  source: string;
  destination: string;
  amount: number; // -100 to 100
  bipolar: boolean;
  auxSource: string;
}

export interface MacroControl {
  index: 1 | 2 | 3 | 4;
  name: string;
  value: number; // 0-100
  sweetSpot: string;
  description: string;
}

export interface FxParam {
  label: string;
  value: string;
}

export interface FxModule {
  module:
    | 'Hyper/Dimension'
    | 'Distortion'
    | 'Chorus'
    | 'Flanger'
    | 'Phaser'
    | 'Delay'
    | 'Reverb'
    | 'Compressor (OTT)'
    | 'EQ'
    | 'Filter'
    | 'Bode Shifter';
  enabled: boolean;
  mix: number; // 0-100%
  params: FxParam[];
}

export interface Serum2Patch {
  id: string;
  name: string;
  category: string;
  vibeTags: string[];
  artistReference: string;
  bpm: number;
  keyNote: string;
  description: string;
  oscA: SerumOscillator;
  oscB: SerumOscillator;
  oscC: SerumOscillator;
  sub: SubOscillator;
  noise: NoiseOscillator;
  filterRouting: 'Serial (F1 -> F2)' | 'Parallel';
  filter1: SerumFilter;
  filter2: SerumFilter;
  env1: SerumEnvelope;
  env2: SerumEnvelope;
  lfos: SerumLfo[];
  modMatrix: ModMatrixEntry[];
  macros: MacroControl[];
  fxRack: FxModule[];
  createdAt?: string;
}
