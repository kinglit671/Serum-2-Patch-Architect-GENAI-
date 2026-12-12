import React from 'react';
import type { FxModule, MacroControl, ModMatrixEntry } from '../types/serum2';
import { PixelKnob } from './PixelKnob';

interface MatrixMacrosFxSectionProps {
  modMatrix: ModMatrixEntry[];
  macros: MacroControl[];
  fxRack: FxModule[];
  macroValues: number[];
  onMacroChange: (index: number, value: number) => void;
  selectedModule: string;
  onSelectModule: (id: string) => void;
}

export const MatrixMacrosFxSection: React.FC<MatrixMacrosFxSectionProps> = ({
  modMatrix,
  macros,
  fxRack,
  macroValues,
  onMacroChange,
  selectedModule,
  onSelectModule,
}) => {
  return (
    <div className="space-y-6">
      {/* Macros + Mod Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Macro Knobs (1-4) */}
        <section
          aria-label="Macro Controls"
          onClick={() => onSelectModule('MACROS')}
          className={`xl:col-span-5 pixel-panel pixel-hover-card p-3.5 space-y-3 ${
            selectedModule === 'MACROS' ? 'pixel-selected-module' : ''
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#401332] pb-2">
            <h2 className="font-pixel-header text-xs text-[#ffe8f5] neon-text-glow">
              MACRO KNOBS (1–4)
            </h2>
            <span className="font-pixel-readout text-base text-[#ff77c8]">
              INTERACTIVE LIVE TWEAK
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {macros.map((macro, idx) => {
              const liveVal = macroValues[idx] ?? macro.value;
              return (
                <div
                  key={macro.index}
                  className="bg-[#08030b] border border-[#451436] p-2.5 flex flex-col gap-2"
                >
                  <PixelKnob
                    label={`M${macro.index}: ${macro.name}`}
                    value={liveVal}
                    size="md"
                    displayValue={`${liveVal}%`}
                    onChange={(next) => onMacroChange(idx, next)}
                  />
                  <div className="font-pixel-readout text-sm text-[#ff77c8] tabular-nums">
                    SWEET SPOT: {macro.sweetSpot}
                  </div>
                  <p className="font-pixel-readout text-base leading-tight text-[#e6bad6]">
                    {macro.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Modulation Matrix */}
        <section
          aria-label="Modulation Matrix"
          onClick={() => onSelectModule('MATRIX')}
          className={`xl:col-span-7 pixel-panel pixel-hover-card p-3.5 space-y-3 ${
            selectedModule === 'MATRIX' ? 'pixel-selected-module' : ''
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#401332] pb-2">
            <h2 className="font-pixel-header text-xs text-[#ffe8f5] neon-text-glow">
              MODULATION MATRIX
            </h2>
            <span className="font-pixel-readout text-base text-[#ff77c8] tabular-nums">
              {modMatrix.length} ASSIGNMENTS
            </span>
          </div>

          <div className="overflow-x-auto border border-[#401332] bg-[#060208]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#4b183a] bg-[#14071c] font-pixel-ui text-[10px] text-[#ff77c8] uppercase">
                  <th className="py-2 px-2.5">Source</th>
                  <th className="py-2 px-2.5">Destination</th>
                  <th className="py-2 px-2.5 text-right">Amount</th>
                  <th className="py-2 px-2.5 text-center">Mode</th>
                  <th className="py-2 px-2.5">Aux Src</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2a0c20] font-pixel-readout text-lg tabular-nums">
                {modMatrix.map((row, idx) => (
                  <tr key={`${row.source}-${row.destination}-${idx}`} className="pixel-row-hover">
                    <td className="py-1.5 px-2.5 text-[#ff77c8] whitespace-nowrap">
                      {row.source}
                    </td>
                    <td className="py-1.5 px-2.5 text-[#ffe8f5]">{row.destination}</td>
                    <td className="py-1.5 px-2.5 text-right text-[#ffe8f5] neon-text-glow whitespace-nowrap">
                      {row.amount > 0 ? `+${row.amount}%` : `${row.amount}%`}
                    </td>
                    <td className="py-1.5 px-2.5 text-center text-[#c79bb7] whitespace-nowrap">
                      {row.bipolar ? 'BIPOLAR <->' : 'UNI ->'}
                    </td>
                    <td className="py-1.5 px-2.5 text-[#c79bb7] whitespace-nowrap">
                      {row.auxSource || 'None'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* FX Rack Signal Chain */}
      <section aria-label="FX Rack Signal Chain" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4b183a] pb-2">
          <h2 className="font-pixel-header text-xs sm:text-sm text-[#ffe8f5] tracking-wide neon-text-glow">
            FX RACK SIGNAL CHAIN
          </h2>
          <span className="font-pixel-readout text-base text-[#ff77c8]">
            ORDERED TOP-TO-BOTTOM PROCESSING
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {fxRack.map((fx, idx) => {
            const moduleKey = `FX_${idx}`;
            const isSelected = selectedModule === moduleKey;
            return (
              <div
                key={`${fx.module}-${idx}`}
                onClick={() => onSelectModule(moduleKey)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectModule(moduleKey);
                  }
                }}
                className={`pixel-fx-card p-3 cursor-pointer flex flex-col justify-between gap-2.5 ${
                  isSelected ? 'pixel-selected-module' : ''
                } ${!fx.enabled ? 'opacity-60' : ''}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5 border-b border-[#3a122e] pb-1.5 mb-2">
                    <span className="font-pixel-header text-[10px] text-[#ffe8f5] truncate">
                      {String(idx + 1).padStart(2, '0')}. {fx.module}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 font-pixel-readout text-sm border ${
                        fx.enabled
                          ? 'bg-[#ff2a9d] text-[#050507] border-[#ffe8f5]'
                          : 'bg-[#190a22] text-[#875c78] border-[#401332]'
                      }`}
                    >
                      {fx.enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>

                  <div className="space-y-1 font-pixel-readout text-base">
                    {fx.params.map((p, pIdx) => (
                      <div
                        key={`${p.label}-${pIdx}`}
                        className="flex items-center justify-between gap-2 border-b border-[#1f0a19] pb-0.5"
                      >
                        <span className="text-[#c79bb7]">{p.label}</span>
                        <span className="text-[#ffe8f5] tabular-nums">{p.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#3a122e] font-pixel-readout text-base">
                  <span className="text-[#ff77c8]">DRY/WET MIX</span>
                  <span className="text-[#ffe8f5] tabular-nums neon-text-glow">{fx.mix}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
