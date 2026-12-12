import React, { useMemo, useState } from 'react';
import { Trash2, ArrowLeftRight, X, Check } from 'lucide-react';
import type { Serum2Patch } from '../types/serum2';

interface PatchLibraryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  patches: Serum2Patch[];
  activePatchId: string;
  onSelectPatch: (patch: Serum2Patch) => void;
  onDeletePatch: (id: string) => void;
}

export const PatchLibraryPanel: React.FC<PatchLibraryPanelProps> = ({
  isOpen,
  onClose,
  patches,
  activePatchId,
  onSelectPatch,
  onDeletePatch,
}) => {
  const [search, setSearch] = useState('');
  const [comparePatchId, setComparePatchId] = useState<string | null>(null);

  const activePatch = patches.find((p) => p.id === activePatchId) || patches[0];
  const comparePatch = patches.find((p) => p.id === comparePatchId) || null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return patches;
    return patches.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.artistReference.toLowerCase().includes(q) ||
        p.vibeTags.some((t) => t.toLowerCase().includes(q))
    );
  }, [patches, search]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Saved Patch Library and Comparison"
    >
      <div className="pixel-panel border-2 border-[#ff2a9d] neon-box-glow w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#4b183a] bg-[#14071c] px-4 py-3">
          <div>
            <h2 className="font-pixel-header text-xs sm:text-sm text-[#ffe8f5] neon-text-glow">
              LOCAL PATCH VAULT ({patches.length})
            </h2>
            <p className="font-pixel-readout text-base text-[#ff77c8]">
              LOAD SAVED SERUM 2 PATCHES OR COMPARE AGAINST THE ACTIVE PATCH
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Patch Library"
            className="pixel-btn p-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search bar */}
        <div className="p-3 border-b border-[#311026] bg-[#08030b] flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by patch name, category, vibe, or artist..."
            className="flex-1 min-w-[220px] bg-[#050208] border border-[#6b2152] focus:border-[#ffe8f5] focus:outline-none px-3 py-1.5 font-pixel-readout text-lg text-[#ffe8f5]"
          />
          {comparePatch && (
            <button
              type="button"
              onClick={() => setComparePatchId(null)}
              className="pixel-chip-active px-3 py-1.5 font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap"
            >
              EXIT COMPARE
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {comparePatch && activePatch && (
            <div className="border-2 border-[#ff77c8] bg-[#120618] p-3 space-y-3">
              <div className="flex items-center justify-between border-b border-[#4b183a] pb-2">
                <span className="font-pixel-header text-[10px] text-[#ffe8f5] neon-text-glow">
                  SIDE-BY-SIDE COMPARISON
                </span>
                <span className="font-pixel-readout text-base text-[#ff77c8]">
                  ACTIVE vs. {comparePatch.name}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-pixel-readout text-base">
                  <thead>
                    <tr className="border-b border-[#4b183a] text-[#ff77c8] font-pixel-ui text-[10px]">
                      <th className="py-1.5 px-2">Parameter</th>
                      <th className="py-1.5 px-2">Active: {activePatch.name}</th>
                      <th className="py-1.5 px-2">Compare: {comparePatch.name}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2a0c20]">
                    <tr>
                      <td className="py-1 px-2 text-[#c79bb7]">Category / BPM</td>
                      <td className="py-1 px-2">{activePatch.category} · {activePatch.bpm} BPM</td>
                      <td className="py-1 px-2">{comparePatch.category} · {comparePatch.bpm} BPM</td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-[#c79bb7]">OSC A</td>
                      <td className="py-1 px-2">
                        [{activePatch.oscA.mode}] {activePatch.oscA.sourceName} · {activePatch.oscA.warpMode} ({activePatch.oscA.warpAmount}%)
                      </td>
                      <td className="py-1 px-2">
                        [{comparePatch.oscA.mode}] {comparePatch.oscA.sourceName} · {comparePatch.oscA.warpMode} ({comparePatch.oscA.warpAmount}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-[#c79bb7]">OSC B</td>
                      <td className="py-1 px-2">
                        {activePatch.oscB.enabled ? `${activePatch.oscB.sourceName} (${activePatch.oscB.unisonVoices}v)` : 'OFF'}
                      </td>
                      <td className="py-1 px-2">
                        {comparePatch.oscB.enabled ? `${comparePatch.oscB.sourceName} (${comparePatch.oscB.unisonVoices}v)` : 'OFF'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-[#c79bb7]">Filter 1</td>
                      <td className="py-1 px-2">
                        {activePatch.filter1.type} @ {Math.round(activePatch.filter1.cutoffHz)} Hz (Res {activePatch.filter1.resonance}%)
                      </td>
                      <td className="py-1 px-2">
                        {comparePatch.filter1.type} @ {Math.round(comparePatch.filter1.cutoffHz)} Hz (Res {comparePatch.filter1.resonance}%)
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-[#c79bb7]">Env 1 (Amp)</td>
                      <td className="py-1 px-2">
                        A {activePatch.env1.attackMs}ms / D {activePatch.env1.decayMs}ms / S {activePatch.env1.sustainPct}% / R {activePatch.env1.releaseMs}ms
                      </td>
                      <td className="py-1 px-2">
                        A {comparePatch.env1.attackMs}ms / D {comparePatch.env1.decayMs}ms / S {comparePatch.env1.sustainPct}% / R {comparePatch.env1.releaseMs}ms
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 px-2 text-[#c79bb7]">FX Chain</td>
                      <td className="py-1 px-2">
                        {activePatch.fxRack.filter((f) => f.enabled).map((f) => f.module).join(' -> ')}
                      </td>
                      <td className="py-1 px-2">
                        {comparePatch.fxRack.filter((f) => f.enabled).map((f) => f.module).join(' -> ')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="text-center py-10 font-pixel-readout text-xl text-[#c79bb7]">
              No saved patches match "{search}".
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filtered.map((p) => {
                const isActive = p.id === activePatchId;
                const isComparing = p.id === comparePatchId;
                return (
                  <div
                    key={p.id}
                    className={`pixel-panel pixel-hover-card p-3 flex flex-col justify-between gap-2.5 ${
                      isActive ? 'pixel-selected-module' : ''
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-pixel-header text-[11px] text-[#ffe8f5] neon-text-glow">
                            {p.name}
                          </h3>
                          <div className="font-pixel-readout text-base text-[#ff77c8]">
                            {p.category} · {p.artistReference} · {p.bpm} BPM
                          </div>
                        </div>
                        {isActive && (
                          <span className="px-2 py-0.5 bg-[#ff2a9d] text-[#050507] font-pixel-ui text-[10px] flex items-center gap-1">
                            <Check className="w-3 h-3" /> LOADED
                          </span>
                        )}
                      </div>
                      <p className="font-pixel-readout text-base text-[#e6bad6] line-clamp-2">
                        {p.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#311026]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPatch(p);
                            onClose();
                          }}
                          className="pixel-btn px-3 py-1 font-pixel-ui text-[10px] cursor-pointer whitespace-nowrap"
                        >
                          {isActive ? 'ACTIVE' : 'LOAD PATCH'}
                        </button>
                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => setComparePatchId(isComparing ? null : p.id)}
                            className={`px-2.5 py-1 font-pixel-ui text-[10px] flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              isComparing ? 'pixel-chip-active' : 'pixel-chip'
                            }`}
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            {isComparing ? 'COMPARING' : 'COMPARE'}
                          </button>
                        )}
                      </div>

                      {patches.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePatch(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="pixel-chip px-2 py-1 text-[#ff77c8] hover:text-[#ffe8f5] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
