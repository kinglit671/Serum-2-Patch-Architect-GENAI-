import React, { useEffect, useState } from 'react';
import type { SerumEnvelope, SerumLfo } from '../types/serum2';

interface EnvelopeLfoSectionProps {
  env1: SerumEnvelope;
  env2: SerumEnvelope;
  lfos: SerumLfo[];
  isAuditioning: boolean;
  selectedModule: string;
  onSelectModule: (id: string) => void;
}

function buildEnvPath(env: SerumEnvelope): string {
  const w = 220;
  const h = 76;
  const padY = 8;
  const usableH = h - padY * 2;

  const totalTime = Math.max(100, env.attackMs + env.holdMs + env.decayMs + env.releaseMs + 250);
  const aX = Math.max(12, Math.round(((env.attackMs / totalTime) * w * 0.72) / 2) * 2);
  const hX = Math.min(w - 60, aX + Math.round(((env.holdMs / totalTime) * w * 0.6) / 2) * 2);
  const dX = Math.min(w - 40, hX + Math.max(20, Math.round(((env.decayMs / totalTime) * w * 0.75) / 2) * 2));
  const susY = Math.round((padY + (1 - env.sustainPct / 100) * usableH) / 2) * 2;
  const sX = Math.min(w - 22, dX + 26);
  const rX = w - 4;

  // Stepped pixel segments for envelope curve
  return `M 4 ${h - padY} L ${aX} ${padY} L ${hX} ${padY} L ${dX} ${susY} L ${sX} ${susY} L ${rX} ${h - padY}`;
}

function buildLfoPath(lfo: SerumLfo): string {
  const w = 220;
  const h = 76;
  const pad = 6;
  const pts = lfo.points && lfo.points.length >= 2
    ? lfo.points
    : [
        { x: 0, y: 0 },
        { x: 50, y: 100 },
        { x: 100, y: 0 },
      ];

  return pts
    .map((p, idx) => {
      const px = Math.round(((p.x / 100) * (w - pad * 2) + pad) / 2) * 2;
      const py = Math.round(((1 - p.y / 100) * (h - pad * 2) + pad) / 2) * 2;
      return `${idx === 0 ? 'M' : 'L'} ${px} ${py}`;
    })
    .join(' ');
}

function formatMs(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${Math.round(ms)}ms`;
}

export const EnvelopeLfoSection: React.FC<EnvelopeLfoSectionProps> = ({
  env1,
  env2,
  lfos,
  isAuditioning,
  selectedModule,
  onSelectModule,
}) => {
  const [activeEnvTab, setActiveEnvTab] = useState<'Env 1' | 'Env 2'>('Env 1');
  const [activeLfoIndex, setActiveLfoIndex] = useState<number>(0);
  const [playheadPct, setPlayheadPct] = useState<number>(0);

  useEffect(() => {
    if (!isAuditioning) {
      setPlayheadPct(0);
      return;
    }
    let frame = 0;
    const interval = window.setInterval(() => {
      frame = (frame + 4) % 100;
      setPlayheadPct(frame);
    }, 45);
    return () => window.clearInterval(interval);
  }, [isAuditioning]);

  const currentEnv = activeEnvTab === 'Env 1' ? env1 : env2;
  const currentLfo = lfos[activeLfoIndex] || lfos[0];

  const envPath = buildEnvPath(currentEnv);
  const lfoPath = currentLfo ? buildLfoPath(currentLfo) : '';

  return (
    <section aria-label="Envelopes and LFO Modulators" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#4b183a] pb-2">
        <h2 className="font-pixel-header text-xs sm:text-sm text-[#ffe8f5] tracking-wide neon-text-glow">
          ENVELOPES &amp; LFO MODULATORS
        </h2>
        <span className="font-pixel-readout text-base text-[#ff77c8]">
          {isAuditioning ? 'MODULATION PLAYHEAD ACTIVE' : 'TRIGGER A NOTE TO ANIMATE CURVES'}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Envelope Viewer */}
        <div
          onClick={() => onSelectModule('ENV')}
          className={`pixel-panel pixel-hover-card p-3.5 flex flex-col gap-3 ${
            selectedModule === 'ENV' ? 'pixel-selected-module' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#401332] pb-2">
            <div className="flex items-center gap-1.5">
              {(['Env 1', 'Env 2'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveEnvTab(tab);
                    onSelectModule('ENV');
                  }}
                  className={`px-2.5 py-1 font-pixel-header text-[10px] whitespace-nowrap shrink-0 cursor-pointer ${
                    activeEnvTab === tab ? 'pixel-chip-active' : 'pixel-chip'
                  }`}
                >
                  {tab.toUpperCase()}
                </button>
              ))}
            </div>
            <span className="font-pixel-readout text-base text-[#ff77c8]">
              {currentEnv.role}
            </span>
          </div>

          {/* Envelope SVG */}
          <div className="bg-[#040206] border-2 border-[#451436] p-2 relative">
            <svg viewBox="0 0 220 76" className="w-full h-24 svg-pixelated block" preserveAspectRatio="none">
              <line x1="0" y1="19" x2="220" y2="19" stroke="#220a1b" strokeWidth="1" />
              <line x1="0" y1="38" x2="220" y2="38" stroke="#280d20" strokeWidth="1" />
              <line x1="0" y1="57" x2="220" y2="57" stroke="#220a1b" strokeWidth="1" />
              <line x1="55" y1="0" x2="55" y2="76" stroke="#220a1b" strokeWidth="1" />
              <line x1="110" y1="0" x2="110" y2="76" stroke="#280d20" strokeWidth="1" />
              <line x1="165" y1="0" x2="165" y2="76" stroke="#220a1b" strokeWidth="1" />

              <path d={`${envPath} L 4 68 Z`} fill="rgba(255, 42, 157, 0.16)" />
              <path
                d={envPath}
                fill="none"
                stroke="#ff2a9d"
                strokeWidth="2.5"
                style={{
                  filter: isAuditioning
                    ? 'drop-shadow(0 0 10px #ff77c8) drop-shadow(0 0 18px #ff2a9d)'
                    : 'drop-shadow(0 0 5px #ff2a9d)',
                }}
              />
              {isAuditioning && (
                <rect
                  x={Math.round((playheadPct / 100) * 216)}
                  y="0"
                  width="3"
                  height="76"
                  fill="#ffe8f5"
                  style={{ filter: 'drop-shadow(0 0 6px #ffe8f5)' }}
                />
              )}
            </svg>
          </div>

          {/* AHDSR readouts */}
          <div className="grid grid-cols-5 gap-2 text-center">
            {[
              { label: 'ATK', val: formatMs(currentEnv.attackMs) },
              { label: 'HOLD', val: formatMs(currentEnv.holdMs) },
              { label: 'DEC', val: formatMs(currentEnv.decayMs) },
              { label: 'SUS', val: `${currentEnv.sustainPct}%` },
              { label: 'REL', val: formatMs(currentEnv.releaseMs) },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-[#09040c] border border-[#401332] px-1.5 py-1.5"
              >
                <div className="font-pixel-ui text-[10px] text-[#c79bb7]">{item.label}</div>
                <div className="font-pixel-readout text-lg text-[#ffe8f5] tabular-nums neon-text-glow">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* LFO 1-4 Viewer */}
        <div
          onClick={() => onSelectModule('LFO')}
          className={`pixel-panel pixel-hover-card p-3.5 flex flex-col gap-3 ${
            selectedModule === 'LFO' ? 'pixel-selected-module' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#401332] pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {lfos.map((lfo, idx) => (
                <button
                  key={lfo.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveLfoIndex(idx);
                    onSelectModule('LFO');
                  }}
                  className={`px-2 py-1 font-pixel-header text-[10px] whitespace-nowrap shrink-0 cursor-pointer ${
                    activeLfoIndex === idx ? 'pixel-chip-active' : 'pixel-chip'
                  }`}
                >
                  {lfo.id}
                </button>
              ))}
            </div>
            {currentLfo && (
              <span className="font-pixel-readout text-base text-[#ff77c8]">
                {currentLfo.shape} · {currentLfo.rate}
              </span>
            )}
          </div>

          {currentLfo && (
            <>
              <div className="bg-[#040206] border-2 border-[#451436] p-2 relative">
                <svg viewBox="0 0 220 76" className="w-full h-24 svg-pixelated block" preserveAspectRatio="none">
                  <line x1="0" y1="38" x2="220" y2="38" stroke="#280d20" strokeWidth="1" />
                  <line x1="55" y1="0" x2="55" y2="76" stroke="#220a1b" strokeWidth="1" />
                  <line x1="110" y1="0" x2="110" y2="76" stroke="#280d20" strokeWidth="1" />
                  <line x1="165" y1="0" x2="165" y2="76" stroke="#220a1b" strokeWidth="1" />

                  <path
                    d={lfoPath}
                    fill="none"
                    stroke="#ff2a9d"
                    strokeWidth="2.5"
                    style={{
                      filter: isAuditioning
                        ? 'drop-shadow(0 0 10px #ff77c8) drop-shadow(0 0 18px #ff2a9d)'
                        : 'drop-shadow(0 0 5px #ff2a9d)',
                    }}
                  />
                  {/* Pixel control nodes */}
                  {currentLfo.points.map((pt, i) => {
                    const px = Math.round(((pt.x / 100) * 208 + 6) / 2) * 2;
                    const py = Math.round(((1 - pt.y / 100) * 64 + 6) / 2) * 2;
                    return (
                      <rect
                        key={`${pt.x}-${pt.y}-${i}`}
                        x={px - 2}
                        y={py - 2}
                        width="4"
                        height="4"
                        fill="#ffe8f5"
                        stroke="#ff2a9d"
                        strokeWidth="1"
                      />
                    );
                  })}
                  {isAuditioning && (
                    <rect
                      x={Math.round((playheadPct / 100) * 216)}
                      y="0"
                      width="3"
                      height="76"
                      fill="#ffe8f5"
                      style={{ filter: 'drop-shadow(0 0 6px #ffe8f5)' }}
                    />
                  )}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#09040c] border border-[#401332] px-2.5 py-2">
                <span className="font-pixel-readout text-base text-[#ffe8f5]">
                  {currentLfo.targetSummary}
                </span>
                <span className="font-pixel-ui text-[10px] text-[#ff77c8] uppercase">
                  MODE: {currentLfo.mode}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
