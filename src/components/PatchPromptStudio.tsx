import React from 'react';
import { Sparkles, Shuffle, AlertTriangle, Loader2 } from 'lucide-react';

export const SOUND_TYPES = [
  'Lead',
  'Bass',
  'Growl',
  'Pluck',
  'Pad',
  'Reese',
  'Acid',
  'Keys',
  'Arp',
  'FX',
];

export const VIBES = [
  'Dark',
  'Lush',
  'Aggressive',
  'Metallic',
  'Dreamy',
  'Retro',
  'Gritty',
  'Cinematic',
];

export const ARTIST_SPECIALS = [
  'Fred again..',
  'Skrillex',
  'Flume',
  'Deadmau5',
  'Porter Robinson',
  'Noisia',
  'Burial',
  'Subtronics',
];

const EXAMPLE_PROMPTS = [
  'dark aggressive Skrillex-style riddim growl with metallic FM movement',
  'lush nostalgic Flume supersaw pad with vinyl wobble and granular choir',
  'hypnotic Noisia neurofunk reese bass with parallel notch and band movement',
  'euphoric Porter Robinson digital bell lead with wide hyper unison and shimmer',
];

interface PatchPromptStudioProps {
  prompt: string;
  onPromptChange: (val: string) => void;
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  onClearTags: () => void;
  onGenerate: () => void;
  onMutate: () => void;
  isGenerating: boolean;
  isMutating: boolean;
  error: string | null;
}

export const PatchPromptStudio: React.FC<PatchPromptStudioProps> = ({
  prompt,
  onPromptChange,
  selectedTags,
  onToggleTag,
  onClearTags,
  onGenerate,
  onMutate,
  isGenerating,
  isMutating,
  error,
}) => {
  const busy = isGenerating || isMutating;

  const renderChipGroup = (title: string, items: string[]) => (
    <div className="space-y-1.5">
      <div className="font-pixel-ui text-[10px] text-[#ff77c8] uppercase tracking-wider">
        {title}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const active = selectedTags.includes(item);
          return (
            <button
              key={item}
              type="button"
              onClick={() => onToggleTag(item)}
              disabled={busy}
              className={`px-2.5 py-1 font-pixel-ui text-[11px] whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'pixel-chip-active' : 'pixel-chip'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      aria-label="Patch Prompt Generator"
      className="pixel-panel p-4 space-y-4 border-2 border-[#ff2a9d]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#401332] pb-2">
        <h2 className="font-pixel-header text-xs text-[#ffe8f5] neon-text-glow">
          ARCHITECT PROMPT CONSOLE
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const random = EXAMPLE_PROMPTS[Math.floor(Math.random() * EXAMPLE_PROMPTS.length)];
              onPromptChange(random);
            }}
            disabled={busy}
            className="pixel-chip px-2.5 py-1 font-pixel-readout text-base cursor-pointer whitespace-nowrap"
          >
            LOAD IDEA
          </button>
          {selectedTags.length > 0 && (
            <button
              type="button"
              onClick={onClearTags}
              disabled={busy}
              className="pixel-chip px-2.5 py-1 font-pixel-readout text-base cursor-pointer whitespace-nowrap"
            >
              CLEAR TAGS ({selectedTags.length})
            </button>
          )}
        </div>
      </div>

      {/* Main Description Input + Action Buttons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <div className="lg:col-span-8">
          <textarea
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !busy) {
                e.preventDefault();
                onGenerate();
              }
            }}
            rows={3}
            disabled={busy}
            placeholder='Describe your sound (e.g., "dark aggressive Skrillex-style riddim growl with metallic FM movement" or "lush nostalgic Flume supersaw pad with vinyl wobble")...'
            aria-label="Synthesizer patch description"
            className="w-full h-full min-h-[84px] bg-[#050208] border-2 border-[#6b2152] focus:border-[#ffe8f5] focus:outline-none p-3 font-pixel-readout text-xl text-[#ffe8f5] placeholder-[#7f516f] resize-y transition-colors"
          />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-2.5 justify-between">
          <button
            type="button"
            onClick={onGenerate}
            disabled={busy}
            className="pixel-btn-primary w-full py-3 px-4 font-pixel-header text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> ARCHITECTING...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> GENERATE PATCH
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onMutate}
            disabled={busy}
            className="pixel-btn w-full py-2.5 px-4 font-pixel-header text-[10px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isMutating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> MUTATING...
              </>
            ) : (
              <>
                <Shuffle className="w-3.5 h-3.5" /> RANDOMIZE / MUTATE PATCH
              </>
            )}
          </button>
        </div>
      </div>

      {/* Quick-Tag Selector Chips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 border-t border-[#311026]">
        {renderChipGroup('Sound Types', SOUND_TYPES)}
        {renderChipGroup('Vibes', VIBES)}
        {renderChipGroup('Artist Specials', ARTIST_SPECIALS)}
      </div>

      {error && (
        <div
          role="alert"
          className="border-2 border-[#ff2a9d] bg-[#2a071a] px-3 py-2.5 flex items-start gap-2.5 text-[#ffe8f5]"
        >
          <AlertTriangle className="w-4 h-4 text-[#ff77c8] shrink-0 mt-0.5" />
          <div className="font-pixel-readout text-lg leading-snug">{error}</div>
        </div>
      )}
    </section>
  );
};
