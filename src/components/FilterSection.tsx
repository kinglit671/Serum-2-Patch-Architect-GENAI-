import React from 'react';
import type { SerumFilter } from '../types/serum2';
import { PixelKnob } from './PixelKnob';

interface FilterSectionProps {
  filter1: SerumFilter;
  filter2: SerumFilter;
  filterRouting: 'Serial (F1 -> F2)' | 'Parallel';
  selectedModule: string;
  onSelectModule: (id: string) => void;
  isAuditioning: boolean;
}

function buildFilterCurvePath(filter: SerumFilter): string {
  const w = 220;
  const h = 72;
  const logMin = Math.log10(20);
  const logMax = Math.log10(20000);
  const cutoffLog = Math.log10(Math.max(20, Math.min(20000, filter.cutoffHz)));
  const cutoffNorm = (cutoffLog - logMin) / (logMax - logMin);
  const resBoost = (filter.resonance / 100) * 24;
  const typeLower = filter.type.toLowerCase();

  const pts: string[] = [];
  const steps = 44;

  for (let i = 0; i <= steps; i++) {
    const xNorm = i / steps;
    let yNorm = 0.5;
    const dist = xNorm - cutoffNorm;

    if (typeLower.includes('high') || typeLower.includes('hp')) {
      yNorm = xNorm < cutoffNorm ? Math.max(0.05, 0.72 - Math.abs(dist) * 2.4) : 0.72;
    } else if (typeLower.includes('band') || typeLower.includes('bp') || typeLower.includes('formant')) {
      yNorm = Math.max(0.08, 0.78 - Math.abs(dist) * 2.6);
    } else if (typeLower.includes('notch')) {
      yNorm = Math.abs(dist) < 0.08 ? 0.12 : 0.72;
    } else if (typeLower.includes('comb') || typeLower.includes('flange')) {
      yNorm = 0.48 + 0.3 * Math.cos((xNorm - cutoffNorm) * 28);
    } else {
      // Lowpass default
      yNorm = xNorm > cutoffNorm ? Math.max(0.05, 0.72 - Math.abs(dist) * 2.5) : 0.72;
    }

    // Add resonance bump around cutoff
    const resPeak = Math.exp(-Math.pow(dist / 0.06, 2)) * (resBoost / h);
    const totalY = Math.max(0.06, Math.min(0.95, yNorm + resPeak));
    const px = Math.round((xNorm * w) / 2) * 2;
    const py = Math.round(((1 - totalY) * h) / 2) * 2;
    pts.push(`${i === 0 ? 'M' : 'L'} ${px} ${py}`);
  }

  return pts.join(' ');
}

const ALL_SOURCES = ['A', 'B', 'C', 'Sub', 'Noise'];

export const FilterSection: React.FC<FilterSectionProps> = ({
  filter1,
  filter2,
  filterRouting,
  selectedModule,
  onSelectModule,
  isAuditioning,
}) => {
  const filters = [filter1, filter2];

  return (
    <section aria-label="Dual Filter Section" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4b183a] pb-2">
        <h2 className="font-pixel-header text-xs sm:text-sm text-[#ffe8f5] tracking-wide neon-text-glow">
          DUAL FILTER MATRIX (F1 · F2)
        </h2>
        <span className="px-2.5 py-0.5 border border-[#ff2a9d] bg-[#1a0822] font-pixel-ui text-xs text-[#ff77c8]">
          ROUTING: {filterRouting.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filters.map((filter) => {
          const moduleKey = `FILTER_${filter.id}`;
          const isSelected = selectedModule === moduleKey;
          const curvePath = buildFilterCurvePath(filter);
          const cutoffLogNorm =
            (Math.log10(Math.max(20, Math.min(20000, filter.cutoffHz))) - Math.log10(20)) /
            (Math.log10(20000) - Math.log10(20));

          return (
            <div
              key={filter.id}
              onClick={() => onSelectModule(moduleKey)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectModule(moduleKey);
                }
              }}
              className={`pixel-panel pixel-hover-card p-3.5 cursor-pointer flex flex-col gap-3 ${
                isSelected ? 'pixel-selected-module' : ''
              } ${!filter.enabled ? 'opacity-65' : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#401332] pb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-1 font-pixel-header text-[10px] border ${
                      filter.enabled
                        ? 'bg-[#ff2a9d] text-[#050507] border-[#ffe8f5] neon-box-glow'
                        : 'bg-[#190a22] text-[#9b6c8b] border-[#4b183a]'
                    }`}
                  >
                    FILTER {filter.id}
                  </span>
                  <span className="font-pixel-ui text-sm text-[#ffe8f5]">{filter.type}</span>
                </div>
                <div className="flex items-center gap-2 font-pixel-readout text-base text-[#ff77c8]">
                  <span>KEYTRACK: {filter.keyTrack ? 'ON' : 'OFF'}</span>
                  <span>·</span>
                  <span>{filter.enabled ? 'ACTIVE' : 'BYPASS'}</span>
                </div>
              </div>

              {/* Filter Response Pixel SVG */}
              <div className="bg-[#040206] border-2 border-[#451436] p-2">
                <div className="flex items-center justify-between text-xs font-pixel-readout text-[#c79bb7] mb-1 tabular-nums">
                  <span>20 Hz</span>
                  <span className="text-[#ffe8f5] neon-text-glow">
                    CUTOFF: {filter.cutoffHz >= 1000 ? `${(filter.cutoffHz / 1000).toFixed(2)} kHz` : `${Math.round(filter.cutoffHz)} Hz`}
                  </span>
                  <span>20 kHz</span>
                </div>
                <svg viewBox="0 0 220 72" className="w-full h-20 svg-pixelated block" preserveAspectRatio="none">
                  <line x1="0" y1="36" x2="220" y2="36" stroke="#280d20" strokeWidth="1" />
                  <line x1="55" y1="0" x2="55" y2="72" stroke="#220a1b" strokeWidth="1" />
                  <line x1="110" y1="0" x2="110" y2="72" stroke="#280d20" strokeWidth="1" />
                  <line x1="165" y1="0" x2="165" y2="72" stroke="#220a1b" strokeWidth="1" />

                  <path
                    d={`${curvePath} L 220 72 L 0 72 Z`}
                    fill={filter.enabled ? 'rgba(255, 42, 157, 0.16)' : 'rgba(90, 40, 75, 0.1)'}
                  />
                  <path
                    d={curvePath}
                    fill="none"
                    stroke={filter.enabled ? '#ff2a9d' : '#5e2b4b'}
                    strokeWidth="2.5"
                    style={
                      filter.enabled
                        ? {
                            filter: isAuditioning
                              ? 'drop-shadow(0 0 9px #ff77c8) drop-shadow(0 0 18px #ff2a9d)'
                              : 'drop-shadow(0 0 5px #ff2a9d)',
                          }
                        : undefined
                    }
                  />
                  {/* Cutoff marker */}
                  <rect
                    x={Math.round(cutoffLogNorm * 216)}
                    y="0"
                    width="2"
                    height="72"
                    fill="#ffe8f5"
                    opacity={filter.enabled ? 0.55 : 0.2}
                  />
                </svg>
              </div>

              {/* Filter Knobs */}
              <div className="grid grid-cols-5 gap-2">
                <PixelKnob
                  label="CUTOFF"
                  value={Math.round(cutoffLogNorm * 100)}
                  displayValue={
                    filter.cutoffHz >= 1000
                      ? `${(filter.cutoffHz / 1000).toFixed(1)}k`
                      : `${Math.round(filter.cutoffHz)}`
                  }
                />
                <PixelKnob
                  label="RES"
                  value={filter.resonance}
                  displayValue={`${filter.resonance}%`}
                />
                <PixelKnob
                  label="DRIVE"
                  value={filter.drive}
                  displayValue={`${filter.drive}%`}
                />
                <PixelKnob
                  label="FAT"
                  value={filter.fat}
                  displayValue={`${filter.fat}%`}
                />
                <PixelKnob
                  label="MIX"
                  value={filter.mix}
                  displayValue={`${filter.mix}%`}
                />
              </div>

              {/* Source Routing */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#311026] pt-2">
                <span className="font-pixel-ui text-[10px] text-[#c79bb7]">ROUTING IN:</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {ALL_SOURCES.map((src) => {
                    const active = filter.oscRouting.some(
                      (r) => r.toLowerCase() === src.toLowerCase()
                    );
                    return (
                      <span
                        key={src}
                        className={`px-2 py-0.5 font-pixel-readout text-sm border ${
                          active
                            ? 'border-[#ff2a9d] bg-[#ff2a9d] text-[#050507] font-bold'
                            : 'border-[#3a122e] bg-[#07030a] text-[#754f68]'
                        }`}
                      >
                        {src}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
