import { useCallback, useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FolderOpen,
  Music,
  Sliders,
} from 'lucide-react';
import { STARTER_PATCHES } from './data/starterPatches';
import type { Serum2Patch } from './types/serum2';
import { downloadPatchJson, patchToMarkdown } from './utils/patchExport';
import { downloadPatchMidi } from './utils/midiExport';
import { PatchPromptStudio } from './components/PatchPromptStudio';
import { OscillatorSection } from './components/OscillatorSection';
import { FilterSection } from './components/FilterSection';
import { EnvelopeLfoSection } from './components/EnvelopeLfoSection';
import { MatrixMacrosFxSection } from './components/MatrixMacrosFxSection';
import { AuditionKeyboard } from './components/AuditionKeyboard';
import { PatchLibraryPanel } from './components/PatchLibraryPanel';

const STORAGE_KEY = 'serum2_patch_library_v1';

function loadInitialLibrary(): Serum2Patch[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to starters
  }
  return STARTER_PATCHES;
}

export default function App() {
  const [library, setLibrary] = useState<Serum2Patch[]>(loadInitialLibrary);
  const [activePatch, setActivePatch] = useState<Serum2Patch>(() => loadInitialLibrary()[0]);
  const [macroValues, setMacroValues] = useState<number[]>(() =>
    loadInitialLibrary()[0].macros.map((m) => m.value)
  );
  const [selectedModule, setSelectedModule] = useState<string>('OSC_A');
  const [isAuditioning, setIsAuditioning] = useState<boolean>(false);

  const [prompt, setPrompt] = useState<string>('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [libraryOpen, setLibraryOpen] = useState<boolean>(false);
  const [copiedMd, setCopiedMd] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [exportedMidi, setExportedMidi] = useState<boolean>(false);

  // Persist library changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    } catch {
      // ignore storage quota errors
    }
  }, [library]);

  // Sync macro values whenever active patch switches
  const selectPatch = useCallback((patch: Serum2Patch) => {
    setActivePatch(patch);
    setMacroValues(patch.macros.map((m) => m.value));
    setError(null);
  }, []);

  const savePatchToLibrary = useCallback((patchToSave: Serum2Patch) => {
    setLibrary((prev) => {
      const exists = prev.some((p) => p.id === patchToSave.id);
      if (exists) {
        return prev.map((p) => (p.id === patchToSave.id ? patchToSave : p));
      }
      return [patchToSave, ...prev];
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }, []);

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleGenerate = async () => {
    if (!prompt.trim() && selectedTags.length === 0) {
      setError('Enter a sound description or select at least one quick-tag chip.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const res = await fetch('/api/patch/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, tags: selectedTags }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate Serum 2 patch.');
      }

      const newPatch = data.patch as Serum2Patch;
      selectPatch(newPatch);
      setLibrary((prev) => [newPatch, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error generating patch.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleMutate = async () => {
    setIsMutating(true);
    setError(null);

    try {
      const res = await fetch('/api/patch/mutate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPatch: activePatch,
          twist: prompt.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to mutate Serum 2 patch.');
      }

      const mutated = data.patch as Serum2Patch;
      selectPatch(mutated);
      setLibrary((prev) => [mutated, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error mutating patch.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleCopyMarkdown = async () => {
    const md = patchToMarkdown(activePatch);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      setError('Clipboard permission denied in this browser context.');
    }
  };

  const handleDeletePatch = (id: string) => {
    setLibrary((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activePatch.id === id && next.length > 0) {
        selectPatch(next[0]);
      }
      return next;
    });
  };

  const handleMacroChange = (index: number, value: number) => {
    setMacroValues((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const isSavedInVault = library.some((p) => p.id === activePatch.id);

  return (
    <div className="min-h-screen pixel-grid-bg text-[#ffe8f5] relative">
      {/* Subtle CRT Scanlines across the entire viewport */}
      <div className="crt-scanlines fixed inset-0 z-40" aria-hidden="true" />

      {/* Top Navigation Contract: Brand — Nav Links — Primary Vault Action */}
      <header className="sticky top-0 z-30 border-b-2 border-[#ff2a9d] bg-[#050507]/95 backdrop-blur-xs">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-pixel-header text-xs sm:text-sm text-[#ffe8f5] neon-title-glow whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Sliders className="w-4 h-4 text-[#ff2a9d]" />
            SERUM 2 PATCH ARCHITECT
          </a>

          <nav className="hidden lg:flex items-center gap-6 font-pixel-ui text-xs text-[#c79bb7]">
            <a href="#oscillators" className="hover:text-[#ffe8f5] hover:underline whitespace-nowrap shrink-0">
              Oscillators
            </a>
            <a href="#filters" className="hover:text-[#ffe8f5] hover:underline whitespace-nowrap shrink-0">
              Filters
            </a>
            <a href="#modulators" className="hover:text-[#ffe8f5] hover:underline whitespace-nowrap shrink-0">
              Envelopes &amp; LFOs
            </a>
            <a href="#matrix-fx" className="hover:text-[#ffe8f5] hover:underline whitespace-nowrap shrink-0">
              Matrix &amp; FX
            </a>
            <a href="#audition" className="hover:text-[#ffe8f5] hover:underline whitespace-nowrap shrink-0">
              Keyboard
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setLibraryOpen(true)}
            className="pixel-btn px-3 py-1.5 font-pixel-header text-[10px] flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#ff77c8]" />
            PATCH VAULT ({library.length})
          </button>
        </div>
      </header>

      <main id="top" className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6 relative z-10">
        {/* Prompt & Quick-Tag Generator */}
        <PatchPromptStudio
          prompt={prompt}
          onPromptChange={setPrompt}
          selectedTags={selectedTags}
          onToggleTag={handleToggleTag}
          onClearTags={() => setSelectedTags([])}
          onGenerate={handleGenerate}
          onMutate={handleMutate}
          isGenerating={isGenerating}
          isMutating={isMutating}
          error={error}
        />

        {/* Quick Starter Switcher + Active Patch Header & Export Bar */}
        <div
          key={activePatch.id}
          className="glitch-reveal space-y-6"
        >
          <section
            aria-label="Active Patch Summary and Export Controls"
            className="pixel-panel p-4 space-y-3 border-2 border-[#6b2152]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-pixel-header text-sm sm:text-lg text-[#ffe8f5] neon-title-glow">
                    {activePatch.name}
                  </h1>
                  <span className="px-2 py-0.5 bg-[#ff2a9d] text-[#050507] font-pixel-header text-[10px]">
                    {activePatch.category.toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-pixel-readout text-lg text-[#ff77c8]">
                  <span>INSPIRATION: {activePatch.artistReference}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePatch.vibeTags.join(' / ')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activePatch.bpm} BPM</span>
                  <span aria-hidden="true">·</span>
                  <span>KEY {activePatch.keyNote}</span>
                </div>
                <p className="font-pixel-readout text-xl leading-snug text-[#ffe8f5]">
                  {activePatch.description}
                </p>
              </div>

              {/* Export & Save Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => savePatchToLibrary(activePatch)}
                  className="pixel-btn px-3 py-2 font-pixel-header text-[10px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {savedNotice || isSavedInVault ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#ff77c8]" />
                      {savedNotice ? 'SAVED!' : 'IN VAULT'}
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5 text-[#ff77c8]" /> SAVE PATCH
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="pixel-btn px-3 py-2 font-pixel-header text-[10px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedMd ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#ff77c8]" /> COPIED RECIPE
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#ff77c8]" /> COPY MARKDOWN
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => downloadPatchJson(activePatch)}
                  className="pixel-btn px-3 py-2 font-pixel-header text-[10px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-[#ff77c8]" /> EXPORT JSON
                </button>

                <button
                  type="button"
                  onClick={() => {
                    downloadPatchMidi(activePatch);
                    setExportedMidi(true);
                    window.setTimeout(() => setExportedMidi(false), 2000);
                  }}
                  className="pixel-btn px-3 py-2 font-pixel-header text-[10px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {exportedMidi ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#ff77c8]" /> MIDI EXPORTED
                    </>
                  ) : (
                    <>
                      <Music className="w-3.5 h-3.5 text-[#ff77c8]" /> EXPORT MIDI
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Recent / Quick Preset Strip */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#311026]">
              <span className="font-pixel-ui text-[10px] text-[#c79bb7] mr-1">
                QUICK PRESETS:
              </span>
              {library.slice(0, 5).map((p) => {
                const active = p.id === activePatch.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPatch(p)}
                    className={`px-2.5 py-1 font-pixel-readout text-base cursor-pointer whitespace-nowrap ${
                      active ? 'pixel-chip-active' : 'pixel-chip'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Playable Web Audio Audition Keyboard */}
          <div id="audition">
            <AuditionKeyboard
              patch={activePatch}
              macroValues={macroValues}
              onAuditionStateChange={setIsAuditioning}
            />
          </div>

          {/* Oscillators A, B, C + Sub + Noise */}
          <div id="oscillators">
            <OscillatorSection
              oscA={activePatch.oscA}
              oscB={activePatch.oscB}
              oscC={activePatch.oscC}
              sub={activePatch.sub}
              noise={activePatch.noise}
              selectedModule={selectedModule}
              onSelectModule={setSelectedModule}
              isAuditioning={isAuditioning}
            />
          </div>

          {/* Dual Filter Section */}
          <div id="filters">
            <FilterSection
              filter1={activePatch.filter1}
              filter2={activePatch.filter2}
              filterRouting={activePatch.filterRouting}
              selectedModule={selectedModule}
              onSelectModule={setSelectedModule}
              isAuditioning={isAuditioning}
            />
          </div>

          {/* Envelopes & LFOs */}
          <div id="modulators">
            <EnvelopeLfoSection
              env1={activePatch.env1}
              env2={activePatch.env2}
              lfos={activePatch.lfos}
              isAuditioning={isAuditioning}
              selectedModule={selectedModule}
              onSelectModule={setSelectedModule}
            />
          </div>

          {/* Macros, Modulation Matrix & FX Rack */}
          <div id="matrix-fx">
            <MatrixMacrosFxSection
              modMatrix={activePatch.modMatrix}
              macros={activePatch.macros}
              fxRack={activePatch.fxRack}
              macroValues={macroValues}
              onMacroChange={handleMacroChange}
              selectedModule={selectedModule}
              onSelectModule={setSelectedModule}
            />
          </div>
        </div>
      </main>

      <PatchLibraryPanel
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        patches={library}
        activePatchId={activePatch.id}
        onSelectPatch={selectPatch}
        onDeletePatch={handleDeletePatch}
      />
    </div>
  );
}
