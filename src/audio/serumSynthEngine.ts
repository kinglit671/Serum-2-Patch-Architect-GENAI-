import type { Serum2Patch, SerumOscillator, WaveformPreset } from '../types/serum2';

interface ActiveVoice {
  stop: (releaseSec: number) => void;
}

function presetToOscType(preset: WaveformPreset): OscillatorType {
  switch (preset) {
    case 'sine':
    case 'fm_complex':
    case 'harmonic_bell':
      return 'sine';
    case 'triangle':
      return 'triangle';
    case 'square':
    case 'pulse':
      return 'square';
    case 'saw':
    case 'reese':
    case 'formant':
    case 'noise_grit':
    default:
      return 'sawtooth';
  }
}

function mapFilterType(typeStr: string): BiquadFilterType {
  const lower = typeStr.toLowerCase();
  if (lower.includes('high') || lower.includes('hp')) return 'highpass';
  if (lower.includes('band') || lower.includes('bp') || lower.includes('formant')) return 'bandpass';
  if (lower.includes('notch')) return 'notch';
  if (lower.includes('comb') || lower.includes('flange')) return 'bandpass';
  return 'lowpass';
}

function parseLfoRateHz(rateStr: string, bpm: number): number {
  const safeBpm = Math.max(60, Math.min(200, bpm || 128));
  const quarterHz = safeBpm / 60;
  const r = rateStr.trim().toLowerCase();
  if (r.endsWith('hz')) {
    const val = parseFloat(r.replace('hz', ''));
    return Number.isFinite(val) ? Math.max(0.1, Math.min(24, val)) : 2;
  }
  if (r.includes('4 bar')) return quarterHz / 16;
  if (r.includes('2 bar')) return quarterHz / 8;
  if (r.includes('1 bar')) return quarterHz / 4;
  if (r.includes('1/2')) return quarterHz / 2;
  if (r.includes('1/4d')) return quarterHz / 1.5;
  if (r.includes('1/4')) return quarterHz;
  if (r.includes('1/8t')) return quarterHz * 3;
  if (r.includes('1/8')) return quarterHz * 2;
  if (r.includes('1/16')) return quarterHz * 4;
  return quarterHz * 2;
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount) * 1.4;
  const nSamples = 1024;
  const buffer = new ArrayBuffer(nSamples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < nSamples; ++i) {
    const x = (i * 2) / nSamples - 1;
    if (k === 0) {
      curve[i] = x;
    } else {
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
  }
  return curve;
}

export class SerumSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private activeVoices = new Map<number, ActiveVoice>();
  private volume = 0.72;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 12;
      compressor.ratio.value = 4;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 1;

      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.22;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(this.ctx, 2.1, 2.6);

      this.dryBus.connect(compressor);
      this.reverbGain.connect(this.reverbNode);
      this.reverbNode.connect(compressor);

      compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createImpulseResponse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
  }

  public setMasterVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public noteOn(midiNote: number, patch: Serum2Patch, macroValues: number[]) {
    if (this.activeVoices.has(midiNote)) {
      this.noteOff(midiNote, patch);
    }

    const ctx = this.ensureContext();
    if (!this.dryBus || !this.reverbGain) return;

    const now = ctx.currentTime;
    const m1 = (macroValues[0] ?? 50) / 100;
    const m2 = (macroValues[1] ?? 50) / 100;
    const m3 = (macroValues[2] ?? 50) / 100;
    const m4 = (macroValues[3] ?? 50) / 100;

    // Reverb mix from FX Rack + Macro 4 influence
    const reverbFx = patch.fxRack.find((f) => f.module === 'Reverb' && f.enabled);
    const revMix = reverbFx ? (reverbFx.mix / 100) * (0.5 + m4 * 0.8) : m4 * 0.25;
    this.reverbGain.gain.setTargetAtTime(Math.min(0.7, revMix), now, 0.03);

    const stoppableNodes: AudioScheduledSourceNode[] = [];
    const voiceAmp = ctx.createGain();

    // Amp Envelope (Env 1)
    const atk = Math.max(0.004, Math.min(2.5, patch.env1.attackMs / 1000));
    const dec = Math.max(0.03, Math.min(4.0, patch.env1.decayMs / 1000));
    const sus = Math.max(0.001, Math.min(1, patch.env1.sustainPct / 100));
    const rel = Math.max(0.02, Math.min(3.0, patch.env1.releaseMs / 1000));

    voiceAmp.gain.setValueAtTime(0.0001, now);
    voiceAmp.gain.linearRampToValueAtTime(0.42, now + atk);
    voiceAmp.gain.exponentialRampToValueAtTime(Math.max(0.005, 0.42 * sus), now + atk + dec);

    // Build Filter 1 -> optional Drive -> optional Filter 2 -> voiceAmp
    const f1 = ctx.createBiquadFilter();
    f1.type = patch.filter1.enabled ? mapFilterType(patch.filter1.type) : 'lowpass';
    const baseCutoff = patch.filter1.enabled
      ? Math.max(45, Math.min(18000, patch.filter1.cutoffHz * (0.55 + m1 * 1.15)))
      : 16000;
    f1.frequency.setValueAtTime(baseCutoff, now);
    f1.Q.setValueAtTime(
      patch.filter1.enabled ? Math.min(18, 0.6 + (patch.filter1.resonance / 100) * 14) : 0.7,
      now
    );

    // Env 2 modulation on Filter 1 cutoff if mapped in modMatrix
    const env2Mod = patch.modMatrix.find(
      (m) => m.source.toLowerCase().includes('env 2') && m.destination.toLowerCase().includes('cutoff')
    );
    if (env2Mod && patch.filter1.enabled) {
      const modPeak = Math.min(18000, baseCutoff + (env2Mod.amount / 100) * 6500);
      const e2Atk = Math.max(0.003, Math.min(1.5, patch.env2.attackMs / 1000));
      const e2Dec = Math.max(0.03, Math.min(3.0, patch.env2.decayMs / 1000));
      f1.frequency.setValueAtTime(baseCutoff, now);
      f1.frequency.linearRampToValueAtTime(Math.max(50, modPeak), now + e2Atk);
      f1.frequency.exponentialRampToValueAtTime(Math.max(50, baseCutoff), now + e2Atk + e2Dec);
    }

    // Distortion waveshaper from FX Rack + Filter Drive
    const distFx = patch.fxRack.find((f) => f.module === 'Distortion' && f.enabled);
    const driveAmt = (patch.filter1.drive * 0.4 + (distFx ? distFx.mix * 0.7 : 0)) * (0.6 + m3 * 0.8);
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(driveAmt);
    shaper.oversample = '2x';

    // Filter 2
    const f2 = ctx.createBiquadFilter();
    f2.type = patch.filter2.enabled ? mapFilterType(patch.filter2.type) : 'lowpass';
    f2.frequency.setValueAtTime(
      patch.filter2.enabled ? Math.max(60, Math.min(18000, patch.filter2.cutoffHz)) : 18500,
      now
    );
    f2.Q.setValueAtTime(
      patch.filter2.enabled ? Math.min(14, 0.7 + (patch.filter2.resonance / 100) * 10) : 0.7,
      now
    );

    f1.connect(shaper);
    shaper.connect(f2);
    f2.connect(voiceAmp);
    voiceAmp.connect(this.dryBus);
    voiceAmp.connect(this.reverbGain);

    // LFO 1 modulation on Filter 1 Cutoff or Osc pitch
    const lfo1 = patch.lfos[0];
    if (lfo1) {
      const lfoOsc = ctx.createOscillator();
      lfoOsc.type = lfo1.shape.toLowerCase().includes('saw')
        ? 'sawtooth'
        : lfo1.shape.toLowerCase().includes('square')
          ? 'square'
          : 'sine';
      lfoOsc.frequency.value = parseLfoRateHz(lfo1.rate, patch.bpm);

      const lfoDepth = ctx.createGain();
      const lfoFilterMapping = patch.modMatrix.find(
        (m) => m.source === 'LFO 1' && m.destination.toLowerCase().includes('cutoff')
      );
      const depthHz = lfoFilterMapping
        ? Math.abs(lfoFilterMapping.amount) * 28 * (0.5 + m2)
        : patch.category === 'Growl' || patch.category === 'Bass'
          ? 1400 * (0.4 + m2)
          : 220 * m2;
      lfoDepth.gain.value = depthHz;
      lfoOsc.connect(lfoDepth);
      lfoDepth.connect(f1.frequency);
      lfoOsc.start(now);
      stoppableNodes.push(lfoOsc);
    }

    // Helper to spawn oscillators A, B, C
    const spawnOsc = (oscCfg: SerumOscillator, fmSourceNode?: OscillatorNode) => {
      if (!oscCfg.enabled || oscCfg.level <= 0) return null;
      const semiOffset = oscCfg.octave * 12 + oscCfg.semitone + oscCfg.fine / 100;
      const baseFreq = 440 * Math.pow(2, (midiNote + semiOffset - 69) / 12);

      const voiceCount = Math.min(5, Math.max(1, oscCfg.unisonVoices));
      const oscGroupGain = ctx.createGain();
      oscGroupGain.gain.value = (oscCfg.level / 100) * (0.5 / Math.sqrt(voiceCount));

      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, oscCfg.pan / 100));
      oscGroupGain.connect(panner);
      panner.connect(f1);

      const detuneSpreadCents = (oscCfg.detune / 100) * 42;
      let primaryOsc: OscillatorNode | null = null;

      for (let v = 0; v < voiceCount; v++) {
        const osc = ctx.createOscillator();
        osc.type = presetToOscType(oscCfg.waveformPreset);
        const offsetNorm = voiceCount === 1 ? 0 : (v / (voiceCount - 1)) * 2 - 1;
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.detune.setValueAtTime(offsetNorm * detuneSpreadCents, now);

        if (
          fmSourceNode &&
          oscCfg.warpMode.toLowerCase().includes('fm') &&
          oscCfg.warpAmount > 0 &&
          v === 0
        ) {
          const fmGain = ctx.createGain();
          fmGain.gain.value = baseFreq * (oscCfg.warpAmount / 100) * (1.5 + m1 * 2.5);
          fmSourceNode.connect(fmGain);
          fmGain.connect(osc.frequency);
        }

        osc.connect(oscGroupGain);
        osc.start(now);
        stoppableNodes.push(osc);
        if (v === 0) primaryOsc = osc;
      }

      return primaryOsc;
    };

    // Spawn Osc B first so it can FM Osc A if needed (even when Osc B level is 0 for pure FM carrier!)
    let oscBModNode: OscillatorNode | undefined;
    if (patch.oscB.enabled) {
      const bSemi = patch.oscB.octave * 12 + patch.oscB.semitone + patch.oscB.fine / 100;
      const bFreq = 440 * Math.pow(2, (midiNote + bSemi - 69) / 12);
      const bCarrier = ctx.createOscillator();
      bCarrier.type = presetToOscType(patch.oscB.waveformPreset);
      bCarrier.frequency.setValueAtTime(bFreq, now);
      bCarrier.start(now);
      stoppableNodes.push(bCarrier);
      oscBModNode = bCarrier;
      spawnOsc(patch.oscB);
    }

    spawnOsc(patch.oscA, oscBModNode);
    spawnOsc(patch.oscC);

    // Sub Oscillator
    if (patch.sub.enabled && patch.sub.level > 0) {
      const subOsc = ctx.createOscillator();
      const subShape = patch.sub.shape.toLowerCase();
      subOsc.type = subShape.includes('tri')
        ? 'triangle'
        : subShape.includes('saw')
          ? 'sawtooth'
          : subShape.includes('square') || subShape.includes('pulse')
            ? 'square'
            : 'sine';
      const subFreq = 440 * Math.pow(2, (midiNote + patch.sub.octave * 12 - 69) / 12);
      subOsc.frequency.setValueAtTime(subFreq, now);

      const subGain = ctx.createGain();
      subGain.gain.value = (patch.sub.level / 100) * 0.45;
      subOsc.connect(subGain);
      if (patch.sub.directOut) {
        subGain.connect(voiceAmp);
      } else {
        subGain.connect(f1);
      }
      subOsc.start(now);
      stoppableNodes.push(subOsc);
    }

    // Noise Oscillator
    if (patch.noise.enabled && patch.noise.level > 0 && this.noiseBuffer) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      noiseSrc.loop = !patch.noise.oneShot;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1200 + (patch.noise.pitch / 100) * 7500;
      noiseFilter.Q.value = 0.8;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = (patch.noise.level / 100) * 0.22;

      noiseSrc.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(f1);
      noiseSrc.start(now);
      stoppableNodes.push(noiseSrc);
    }

    this.activeVoices.set(midiNote, {
      stop: (releaseSec: number) => {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const actualRel = Math.max(0.03, releaseSec || rel);
        voiceAmp.gain.cancelScheduledValues(t);
        voiceAmp.gain.setValueAtTime(Math.max(0.0001, voiceAmp.gain.value), t);
        voiceAmp.gain.exponentialRampToValueAtTime(0.0001, t + actualRel);
        window.setTimeout(() => {
          stoppableNodes.forEach((n) => {
            try {
              n.stop();
              n.disconnect();
            } catch {
              // ignore already stopped
            }
          });
          voiceAmp.disconnect();
        }, Math.ceil(actualRel * 1000) + 40);
      },
    });
  }

  public noteOff(midiNote: number, patch?: Serum2Patch) {
    const voice = this.activeVoices.get(midiNote);
    if (!voice) return;
    const rel = patch ? Math.max(0.02, Math.min(3.0, patch.env1.releaseMs / 1000)) : 0.15;
    voice.stop(rel);
    this.activeVoices.delete(midiNote);
  }

  public panic() {
    this.activeVoices.forEach((v) => v.stop(0.03));
    this.activeVoices.clear();
  }
}

export const serumSynth = new SerumSynthEngine();
