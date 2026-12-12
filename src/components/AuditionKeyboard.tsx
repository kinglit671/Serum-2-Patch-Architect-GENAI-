import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Play, Square } from 'lucide-react';
import type { Serum2Patch } from '../types/serum2';
import { serumSynth } from '../audio/serumSynthEngine';
import { buildTailoredMidiPattern } from '../utils/midiExport';

interface AuditionKeyboardProps {
  patch: Serum2Patch;
  macroValues: number[];
  onAuditionStateChange: (active: boolean) => void;
}

interface KeyDef {
  noteOffset: number; // semitones from C
  label: string;
  keyHint: string;
  isBlack: boolean;
  blackOffsetIndex?: number; // positioning relative to white keys
}

const KEYS: KeyDef[] = [
  { noteOffset: 0, label: 'C', keyHint: 'A', isBlack: false },
  { noteOffset: 1, label: 'C#', keyHint: 'W', isBlack: true, blackOffsetIndex: 0 },
  { noteOffset: 2, label: 'D', keyHint: 'S', isBlack: false },
  { noteOffset: 3, label: 'D#', keyHint: 'E', isBlack: true, blackOffsetIndex: 1 },
  { noteOffset: 4, label: 'E', keyHint: 'D', isBlack: false },
  { noteOffset: 5, label: 'F', keyHint: 'F', isBlack: false },
  { noteOffset: 6, label: 'F#', keyHint: 'T', isBlack: true, blackOffsetIndex: 3 },
  { noteOffset: 7, label: 'G', keyHint: 'G', isBlack: false },
  { noteOffset: 8, label: 'G#', keyHint: 'Y', isBlack: true, blackOffsetIndex: 4 },
  { noteOffset: 9, label: 'A', keyHint: 'H', isBlack: false },
  { noteOffset: 10, label: 'A#', keyHint: 'U', isBlack: true, blackOffsetIndex: 5 },
  { noteOffset: 11, label: 'B', keyHint: 'J', isBlack: false },
  { noteOffset: 12, label: 'C+', keyHint: 'K', isBlack: false },
];

const KEY_CODE_MAP: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
};

export const AuditionKeyboard: React.FC<AuditionKeyboardProps> = ({
  patch,
  macroValues,
  onAuditionStateChange,
}) => {
  const [octaveShift, setOctaveShift] = useState<number>(() => {
    const k = patch.keyNote.toUpperCase();
    if (k.includes('1')) return -1;
    if (k.includes('2')) return -1;
    return 0;
  });
  const [activeOffsets, setActiveOffsets] = useState<Set<number>>(new Set());
  const [volume, setVolume] = useState<number>(72);
  const [demoPlaying, setDemoPlaying] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const demoTimeoutRef = useRef<number[]>([]);

  const baseMidi = 60 + octaveShift * 12; // C4 = 60, C3 = 48

  useEffect(() => {
    onAuditionStateChange(activeOffsets.size > 0 || demoPlaying);
  }, [activeOffsets.size, demoPlaying, onAuditionStateChange]);

  // Reset octave hint when patch changes
  useEffect(() => {
    const k = patch.keyNote.toUpperCase();
    if (k.includes('1') || k.includes('2')) {
      setOctaveShift(-1);
    } else {
      setOctaveShift(0);
    }
  }, [patch.id, patch.keyNote]);

  const triggerNoteOn = (offset: number) => {
    const midi = baseMidi + offset;
    serumSynth.noteOn(midi, patch, macroValues);
    setActiveOffsets((prev) => {
      if (prev.has(offset)) return prev;
      const next = new Set(prev);
      next.add(offset);
      return next;
    });
  };

  const triggerNoteOff = (offset: number) => {
    const midi = baseMidi + offset;
    serumSynth.noteOff(midi, patch);
    setActiveOffsets((prev) => {
      if (!prev.has(offset)) return prev;
      const next = new Set(prev);
      next.delete(offset);
      return next;
    });
  };

  // Computer Keyboard Mapping (A-K + W E T Y U)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const offset = KEY_CODE_MAP[e.key.toLowerCase()];
      if (offset !== undefined) {
        triggerNoteOn(offset);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const offset = KEY_CODE_MAP[e.key.toLowerCase()];
      if (offset !== undefined) {
        triggerNoteOff(offset);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  });

  // Live Pixel Oscilloscope Animation
  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#050208';
      ctx.fillRect(0, 0, w, h);

      // Subtle center line
      ctx.fillStyle = '#2d0e22';
      ctx.fillRect(0, Math.floor(h / 2), w, 1);

      const analyser = serumSynth.getAnalyser();
      if (!analyser) return;
      const bufferLen = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLen);
      analyser.getByteTimeDomainData(dataArray);

      ctx.fillStyle = '#ff2a9d';
      const step = Math.max(1, Math.floor(bufferLen / 64));
      const barW = Math.max(2, Math.floor(w / 64));

      for (let i = 0; i < 64; i++) {
        const sample = dataArray[i * step] ?? 128;
        const norm = (sample - 128) / 128;
        const y = Math.round((h / 2 + norm * (h * 0.44)) / 2) * 2;
        ctx.fillStyle = '#ff2a9d';
        ctx.fillRect(i * barW, y - 2, barW - 1, 4);
        ctx.fillStyle = '#ffe8f5';
        ctx.fillRect(i * barW, y - 1, barW - 1, 2);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, []);

  const stopDemo = () => {
    demoTimeoutRef.current.forEach((id) => window.clearTimeout(id));
    demoTimeoutRef.current = [];
    serumSynth.panic();
    setActiveOffsets(new Set());
    setDemoPlaying(false);
  };

  const playDemoRiff = () => {
    if (demoPlaying) {
      stopDemo();
      return;
    }
    setDemoPlaying(true);

    const msPerTick = 60000 / (Math.max(60, Math.min(220, patch.bpm || 128)) * 480);
    // Play first 2 bars of the tailored MIDI pattern so auditioning feels snappy & musical
    const pattern = buildTailoredMidiPattern(patch).filter((n) => n.startTick < 480 * 8);
    const ids: number[] = [];

    pattern.forEach((n) => {
      const startMs = Math.round(n.startTick * msPerTick);
      const durMs = Math.max(60, Math.round(n.durationTicks * msPerTick));
      const keyOffset = ((n.pitch - baseMidi) % 12 + 12) % 12;

      ids.push(
        window.setTimeout(() => {
          serumSynth.noteOn(n.pitch, patch, macroValues);
          setActiveOffsets((prev) => {
            const next = new Set(prev);
            next.add(keyOffset);
            return next;
          });
        }, startMs)
      );
      ids.push(
        window.setTimeout(() => {
          serumSynth.noteOff(n.pitch, patch);
          setActiveOffsets((prev) => {
            const next = new Set(prev);
            next.delete(keyOffset);
            return next;
          });
        }, startMs + durMs)
      );
    });

    const totalEndMs =
      pattern.reduce((acc, n) => Math.max(acc, Math.round((n.startTick + n.durationTicks) * msPerTick)), 0) + 120;
    ids.push(
      window.setTimeout(() => {
        setActiveOffsets(new Set());
        setDemoPlaying(false);
      }, totalEndMs)
    );
    demoTimeoutRef.current = ids;
  };

  useEffect(() => {
    return () => {
      demoTimeoutRef.current.forEach((id) => window.clearTimeout(id));
      serumSynth.panic();
    };
  }, []);

  const whiteKeys = KEYS.filter((k) => !k.isBlack);
  const blackKeys = KEYS.filter((k) => k.isBlack);

  return (
    <section
      aria-label="Web Audio Audition Synth Keyboard"
      className="pixel-panel p-3.5 space-y-3 border-2 border-[#ff2a9d] neon-box-glow"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#401332] pb-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-pixel-header text-xs text-[#ffe8f5] neon-text-glow">
            WEB AUDIO AUDITION SYNTH
          </h2>
          <span className="font-pixel-readout text-base text-[#ff77c8]">
            KEYS: A–K (WHITE) · W E T Y U (SHARPS)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Octave controls */}
          <div className="flex items-center border border-[#591c45] bg-[#08030b]">
            <button
              type="button"
              onClick={() => setOctaveShift((o) => Math.max(-2, o - 1))}
              className="px-2 py-1 font-pixel-header text-[10px] text-[#ffe8f5] hover:bg-[#ff2a9d] hover:text-[#050507] cursor-pointer"
            >
              -OCT
            </button>
            <span className="px-2.5 py-1 font-pixel-readout text-base text-[#ff77c8] tabular-nums">
              C{4 + octaveShift}
            </span>
            <button
              type="button"
              onClick={() => setOctaveShift((o) => Math.min(2, o + 1))}
              className="px-2 py-1 font-pixel-header text-[10px] text-[#ffe8f5] hover:bg-[#ff2a9d] hover:text-[#050507] cursor-pointer"
            >
              +OCT
            </button>
          </div>

          {/* Volume */}
          <label className="flex items-center gap-1.5 px-2 py-1 border border-[#591c45] bg-[#08030b]">
            <Volume2 className="w-3.5 h-3.5 text-[#ff77c8]" />
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              aria-label="Master Synth Volume"
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                serumSynth.setMasterVolume(v / 100);
              }}
              className="w-20 accent-[#ff2a9d] cursor-pointer"
            />
          </label>

          {/* Audition Riff */}
          <button
            type="button"
            onClick={playDemoRiff}
            className="pixel-btn px-3 py-1.5 font-pixel-header text-[10px] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {demoPlaying ? (
              <>
                <Square className="w-3 h-3 fill-current" /> STOP DEMO
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" /> AUDITION RIFF
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* 1-Octave+ Interactive Pixel Keyboard */}
        <div className="lg:col-span-9 relative h-32 select-none">
          <div className="grid grid-cols-8 gap-1.5 h-full">
            {whiteKeys.map((wk) => {
              const isActive = activeOffsets.has(wk.noteOffset);
              return (
                <button
                  key={wk.noteOffset}
                  type="button"
                  onMouseDown={() => triggerNoteOn(wk.noteOffset)}
                  onMouseUp={() => triggerNoteOff(wk.noteOffset)}
                  onMouseLeave={() => triggerNoteOff(wk.noteOffset)}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    triggerNoteOn(wk.noteOffset);
                  }}
                  onTouchEnd={() => triggerNoteOff(wk.noteOffset)}
                  className={`pixel-key-white h-full flex flex-col justify-end items-center pb-2 cursor-pointer ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  <span className="font-pixel-header text-[9px]">{wk.label}</span>
                  <span className="font-pixel-readout text-sm opacity-80">[{wk.keyHint}]</span>
                </button>
              );
            })}
          </div>

          {/* Black keys overlay */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[58%]">
            {blackKeys.map((bk) => {
              const isActive = activeOffsets.has(bk.noteOffset);
              const leftPct = (((bk.blackOffsetIndex ?? 0) + 1) / 8) * 100 - 4.2;
              return (
                <button
                  key={bk.noteOffset}
                  type="button"
                  style={{ left: `${leftPct}%`, width: '8.4%' }}
                  onMouseDown={() => triggerNoteOn(bk.noteOffset)}
                  onMouseUp={() => triggerNoteOff(bk.noteOffset)}
                  onMouseLeave={() => triggerNoteOff(bk.noteOffset)}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    triggerNoteOn(bk.noteOffset);
                  }}
                  onTouchEnd={() => triggerNoteOff(bk.noteOffset)}
                  className={`pointer-events-auto absolute top-0 h-full pixel-key-black flex flex-col justify-end items-center pb-1.5 cursor-pointer z-10 ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  <span className="font-pixel-ui text-[9px] text-[#ffe8f5]">{bk.label}</span>
                  <span className="font-pixel-readout text-xs text-[#ff77c8]">[{bk.keyHint}]</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Pixel Oscilloscope */}
        <div className="lg:col-span-3 bg-[#050208] border-2 border-[#591c45] p-2 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[10px] font-pixel-ui text-[#ff77c8] mb-1">
            <span>SCOPE OUT</span>
            <span className="tabular-nums">{patch.bpm} BPM · {patch.keyNote}</span>
          </div>
          <canvas
            ref={canvasRef}
            width={240}
            height={88}
            className="w-full h-22 block border border-[#311026]"
          />
        </div>
      </div>
    </section>
  );
};
