import React from 'react';
import type {
  NoiseOscillator,
  SerumOscillator,
  SubOscillator,
  WaveformPreset,
} from '../types/serum2';
import { PixelKnob } from './PixelKnob';

interface OscillatorSectionProps {
  oscA: SerumOscillator;
  oscB: SerumOscillator;
  oscC: SerumOscillator;
  sub: SubOscillator;
  noise: NoiseOscillator;
  selectedModule: string;
  onSelectModule: (id: string) => void;
  isAuditioning: boolean;
}

function buildPixelWaveformPath(preset: WaveformPreset, wtPosition: number, warpAmount: number): string {
  const width = 180;
  const height = 64;
  const mid = height / 2;
  const steps = 36;
  const wtFactor = wtPosition / 100;
  const warpFactor = warpAmount / 100;

  const points: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const warpedT = Math.pow(t, 1 - warpFactor * 0.45);
    const phase = warpedT * Math.PI * 2;
    let yVal = 0;

    switch (preset) {
      case 'sine':
        yVal = Math.sin(phase + wtFactor * Math.sin(phase * 2));
        break;
      case 'triangle':
        yVal = 1 - 4 * Math.abs(Math.round(warpedT - 0.25) - (warpedT - 0.25));
        break;
      case 'saw':
        yVal = 1 - 2 * ((warpedT + wtFactor * 0.2) % 1);
        break;
      case 'square':
        yVal = warpedT < 0.5 ? 0.85 : -0.85;
        break;
      case 'pulse':
        yVal = warpedT < 0.22 + wtFactor * 0.35 ? 0.9 : -0.9;
        break;
      case 'fm_complex':
        yVal = Math.sin(phase + (1.2 + wtFactor * 2.8) * Math.sin(phase * 3));
        break;
      case 'reese':
        yVal =
          0.55 * (1 - 2 * (warpedT % 1)) +
          0.45 * (1 - 2 * ((warpedT * 1.04 + 0.33) % 1));
        break;
      case 'formant':
        yVal =
          Math.sin(phase) * 0.5 +
          Math.sin(phase * (3 + Math.round(wtFactor * 4))) * 0.45 * Math.exp(-t * 1.1);
        break;
      case 'harmonic_bell':
        yVal =
          0.6 * Math.sin(phase) +
          0.35 * Math.sin(phase * 2.41) +
          0.25 * Math.cos(phase * 4.8 + wtFactor * 2);
        break;
      case 'noise_grit':
        yVal =
          0.6 * Math.sin(phase * 2) +
          0.4 * Math.sin(i * 17.3 + wtFactor * 10);
        break;
      default:
        yVal = Math.sin(phase);
    }

    const clampedY = Math.max(-1, Math.min(1, yVal));
    // Snap to 2px pixel steps for authentic retro wavetable grid look
    const px = Math.round((t * width) / 2) * 2;
    const py = Math.round((mid - clampedY * (mid - 7)) / 2) * 2;
    points.push(`${i === 0 ? 'M' : 'L'} ${px} ${py}`);
  }
  return points.join(' ');
}

const MODE_TAG_MAP: Record<string, string> = {
  Wavetable: 'WT',
  Multisample: 'MSMP',
  Sample: 'SMPL',
  Granular: 'GRN',
  Spectral: 'SPEC',
};

export const OscillatorSection: React.FC<OscillatorSectionProps> = ({
  oscA,
  oscB,
  oscC,
  sub,
  noise,
  selectedModule,
  onSelectModule,
  isAuditioning,
}) => {
  const oscillators = [oscA, oscB, oscC];

  return (
    <section aria-label="Oscillator Rack" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4b183a] pb-2">
        <h2 className="font-pixel-header text-xs sm:text-sm text-[#ffe8f5] tracking-wide neon-text-glow">
          OSCILLATOR SECTION (A · B · C · SUB · NOISE)
        </h2>
        <span className="font-pixel-readout text-base text-[#ff77c8]">
          SERUM 2 MULTIMODE ENGINE
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {oscillators.map((osc) => {
          const moduleKey = `OSC_${osc.id}`;
          const isSelected = selectedModule === moduleKey;
          const wavePath = buildPixelWaveformPath(
            osc.waveformPreset,
            osc.wtPosition,
            osc.warpAmount
          );

          return (
            <div
              key={osc.id}
              onClick={() => onSelectModule(moduleKey)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectModule(moduleKey);
                }
              }}
              className={`pixel-panel pixel-hover-card p-3 cursor-pointer flex flex-col gap-3 ${
                isSelected ? 'pixel-selected-module' : ''
              } ${!osc.enabled ? 'opacity-65' : ''}`}
            >
              {/* Header row */}
              <div className="flex items-center justify-between gap-2 border-b border-[#401332] pb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2 py-1 font-pixel-header text-[10px] border ${
                      osc.enabled
                        ? 'bg-[#ff2a9d] text-[#050507] border-[#ffe8f5] neon-box-glow'
                        : 'bg-[#190a22] text-[#9b6c8b] border-[#4b183a]'
                    }`}
                  >
                    OSC {osc.id}
                  </span>
                  <span className="font-pixel-ui text-xs text-[#ff77c8] whitespace-nowrap">
                    [{MODE_TAG_MAP[osc.mode] || osc.mode}] {osc.mode}
                  </span>
                </div>
                <span
                  className={`font-pixel-readout text-base uppercase ${
                    osc.enabled ? 'text-[#ffe8f5]' : 'text-[#875c78]'
                  }`}
                >
                  {osc.enabled ? 'ACTIVE' : 'BYPASS'}
                </span>
              </div>

              {/* Source & Pitch bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#07030a] border border-[#3a122e] px-2.5 py-1.5">
                <span className="font-pixel-ui text-xs text-[#ffe8f5] truncate max-w-[200px]">
                  {osc.sourceName}
                </span>
                <div className="flex items-center gap-2 font-pixel-readout text-base text-[#ff77c8] tabular-nums">
                  <span>OCT {osc.octave >= 0 ? `+${osc.octave}` : osc.octave}</span>
                  <span>·</span>
                  <span>SEMI {osc.semitone >= 0 ? `+${osc.semitone}` : osc.semitone}</span>
                  <span>·</span>
                  <span>{osc.fine >= 0 ? `+${osc.fine}` : osc.fine}ct</span>
                </div>
              </div>

              {/* Pixel SVG Wavetable Scope */}
              <div className="relative bg-[#040206] border-2 border-[#451436] p-2 overflow-hidden">
                <div className="flex items-center justify-between text-[11px] font-pixel-readout text-[#c79bb7] mb-1">
                  <span>WT POS: {osc.wtPosition}%</span>
                  <span>
                    WARP: {osc.warpMode} ({osc.warpAmount}%)
                  </span>
                </div>
                <svg
                  viewBox="0 0 180 64"
                  className="w-full h-16 svg-pixelated block"
                  preserveAspectRatio="none"
                >
                  {/* Pixel grid */}
                  <line x1="0" y1="32" x2="180" y2="32" stroke="#2f0f24" strokeWidth="1" />
                  <line x1="45" y1="0" x2="45" y2="64" stroke="#250c1d" strokeWidth="1" />
                  <line x1="90" y1="0" x2="90" y2="64" stroke="#2f0f24" strokeWidth="1" />
                  <line x1="135" y1="0" x2="135" y2="64" stroke="#250c1d" strokeWidth="1" />

                  <path
                    d={wavePath}
                    fill="none"
                    stroke={osc.enabled ? '#ff2a9d' : '#5e2b4b'}
                    strokeWidth="2.5"
                    style={
                      osc.enabled
                        ? {
                            filter: isAuditioning
                              ? 'drop-shadow(0 0 8px #ff77c8) drop-shadow(0 0 14px #ff2a9d)'
                              : 'drop-shadow(0 0 5px #ff2a9d)',
                          }
                        : undefined
                    }
                  />
                  {osc.enabled && (
                    <path
                      d={wavePath}
                      fill="none"
                      stroke="#ffe8f5"
                      strokeWidth="1"
                      opacity="0.7"
                    />
                  )}
                </svg>
              </div>

              {/* Knobs grid */}
              <div className="grid grid-cols-3 sm:grid-cols-6 xl:grid-cols-3 gap-2">
                <PixelKnob
                  label="WT POS"
                  value={osc.wtPosition}
                  displayValue={`${osc.wtPosition}%`}
                />
                <PixelKnob
                  label="UNISON"
                  value={osc.unisonVoices}
                  min={1}
                  max={16}
                  displayValue={`${osc.unisonVoices}V`}
                />
                <PixelKnob
                  label="DETUNE"
                  value={osc.detune}
                  displayValue={`${osc.detune}%`}
                />
                <PixelKnob
                  label="BLEND"
                  value={osc.blend}
                  displayValue={`${osc.blend}%`}
                />
                <PixelKnob
                  label="WARP"
                  value={osc.warpAmount}
                  displayValue={`${osc.warpAmount}%`}
                />
                <PixelKnob
                  label="LEVEL"
                  value={osc.level}
                  displayValue={`${osc.level}%`}
                />
              </div>

              <div className="flex items-center justify-between text-xs font-pixel-readout text-[#c79bb7] border-t border-[#311026] pt-1.5 tabular-nums">
                <span>PAN: {osc.pan === 0 ? 'CENTER' : osc.pan > 0 ? `${osc.pan}R` : `${Math.abs(osc.pan)}L`}</span>
                <span>WARP MODE: {osc.warpMode.toUpperCase()}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub & Noise Oscillators */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          onClick={() => onSelectModule('SUB')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectModule('SUB');
            }
          }}
          className={`pixel-panel pixel-hover-card p-3 cursor-pointer ${
            selectedModule === 'SUB' ? 'pixel-selected-module' : ''
          } ${!sub.enabled ? 'opacity-65' : ''}`}
        >
          <div className="flex items-center justify-between border-b border-[#401332] pb-2 mb-3">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 font-pixel-header text-[10px] border ${
                  sub.enabled
                    ? 'bg-[#ff2a9d] text-[#050507] border-[#ffe8f5]'
                    : 'bg-[#190a22] text-[#9b6c8b] border-[#4b183a]'
                }`}
              >
                SUB OSC
              </span>
              <span className="font-pixel-ui text-xs text-[#ffe8f5]">{sub.shape}</span>
            </div>
            <span
              className={`px-2 py-0.5 font-pixel-readout text-sm border ${
                sub.directOut
                  ? 'border-[#ff2a9d] text-[#ffe8f5] bg-[#2f0a21]'
                  : 'border-[#401332] text-[#9b6c8b]'
              }`}
            >
              DIRECT OUT: {sub.directOut ? 'ON' : 'OFF'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <PixelKnob
              label="OCTAVE"
              value={sub.octave}
              min={-4}
              max={2}
              bipolar
              displayValue={sub.octave >= 0 ? `+${sub.octave}` : `${sub.octave}`}
            />
            <PixelKnob
              label="PAN"
              value={sub.pan}
              min={-100}
              max={100}
              bipolar
              displayValue={sub.pan === 0 ? 'C' : sub.pan > 0 ? `${sub.pan}R` : `${Math.abs(sub.pan)}L`}
            />
            <PixelKnob label="LEVEL" value={sub.level} displayValue={`${sub.level}%`} />
          </div>
        </div>

        <div
          onClick={() => onSelectModule('NOISE')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectModule('NOISE');
            }
          }}
          className={`pixel-panel pixel-hover-card p-3 cursor-pointer ${
            selectedModule === 'NOISE' ? 'pixel-selected-module' : ''
          } ${!noise.enabled ? 'opacity-65' : ''}`}
        >
          <div className="flex items-center justify-between border-b border-[#401332] pb-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`px-2 py-0.5 font-pixel-header text-[10px] border ${
                  noise.enabled
                    ? 'bg-[#ff2a9d] text-[#050507] border-[#ffe8f5]'
                    : 'bg-[#190a22] text-[#9b6c8b] border-[#4b183a]'
                }`}
              >
                NOISE OSC
              </span>
              <span className="font-pixel-ui text-xs text-[#ffe8f5] truncate">
                {noise.sampleType}
              </span>
            </div>
            <div className="flex items-center gap-2 font-pixel-readout text-sm text-[#ff77c8]">
              <span>1-SHOT: {noise.oneShot ? 'ON' : 'OFF'}</span>
              <span>·</span>
              <span>KEY: {noise.keyTrack ? 'ON' : 'OFF'}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <PixelKnob label="PITCH" value={noise.pitch} displayValue={`${noise.pitch}%`} />
            <PixelKnob
              label="PAN"
              value={noise.pan}
              min={-100}
              max={100}
              bipolar
              displayValue={noise.pan === 0 ? 'C' : noise.pan > 0 ? `${noise.pan}R` : `${Math.abs(noise.pan)}L`}
            />
            <PixelKnob label="LEVEL" value={noise.level} displayValue={`${noise.level}%`} />
          </div>
        </div>
      </div>
    </section>
  );
};
