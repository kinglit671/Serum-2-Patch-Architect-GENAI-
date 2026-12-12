import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const oscillatorSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: 'Oscillator letter: A, B, or C' },
    enabled: { type: Type.BOOLEAN },
    mode: {
      type: Type.STRING,
      description: 'One of: Wavetable, Multisample, Sample, Granular, Spectral',
    },
    sourceName: {
      type: Type.STRING,
      description: 'Authentic Serum 2 wavetable, multisample, granular, or spectral source name',
    },
    wtPosition: { type: Type.NUMBER, description: '0 to 100 percent' },
    octave: { type: Type.INTEGER, description: '-4 to +4' },
    semitone: { type: Type.INTEGER, description: '-12 to +12' },
    fine: { type: Type.INTEGER, description: '-100 to +100 cents' },
    unisonVoices: { type: Type.INTEGER, description: '1 to 16 voices' },
    detune: { type: Type.NUMBER, description: '0 to 100 percent' },
    blend: { type: Type.NUMBER, description: '0 to 100 percent' },
    level: { type: Type.NUMBER, description: '0 to 100 percent' },
    pan: { type: Type.INTEGER, description: '-100 to +100' },
    warpMode: {
      type: Type.STRING,
      description: 'e.g. Off, FM (from B), FM (from A), Sync, Bend +, Bend -, Bend +/-, PD, Asym +, Asym -, Mirror, Remap',
    },
    warpAmount: { type: Type.NUMBER, description: '0 to 100 percent' },
    waveformPreset: {
      type: Type.STRING,
      description: 'One of: sine, triangle, saw, square, pulse, fm_complex, reese, formant, harmonic_bell, noise_grit',
    },
  },
  required: [
    'id',
    'enabled',
    'mode',
    'sourceName',
    'wtPosition',
    'octave',
    'semitone',
    'fine',
    'unisonVoices',
    'detune',
    'blend',
    'level',
    'pan',
    'warpMode',
    'warpAmount',
    'waveformPreset',
  ],
};

const filterSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.INTEGER, description: '1 or 2' },
    enabled: { type: Type.BOOLEAN },
    type: {
      type: Type.STRING,
      description: 'Authentic Serum 2 filter type e.g. MG Low 24, MG Low 12, Comb-, Comb+, Reverb, Flange, Formant I, Band 12, High 24, Notch',
    },
    cutoffHz: { type: Type.NUMBER, description: '20 to 20000 Hz' },
    resonance: { type: Type.NUMBER, description: '0 to 100 percent' },
    drive: { type: Type.NUMBER, description: '0 to 100 percent' },
    fat: { type: Type.NUMBER, description: '0 to 100 percent' },
    mix: { type: Type.NUMBER, description: '0 to 100 percent' },
    keyTrack: { type: Type.BOOLEAN },
    oscRouting: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'List of routed sources e.g. A, B, C, Sub, Noise',
    },
  },
  required: [
    'id',
    'enabled',
    'type',
    'cutoffHz',
    'resonance',
    'drive',
    'fat',
    'mix',
    'keyTrack',
    'oscRouting',
  ],
};

const envelopeSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: 'Env 1 or Env 2' },
    role: { type: Type.STRING, description: 'e.g. Amp Envelope or Filter / Pitch Pluck' },
    attackMs: { type: Type.NUMBER, description: '0.5 to 10000 ms' },
    holdMs: { type: Type.NUMBER, description: '0 to 5000 ms' },
    decayMs: { type: Type.NUMBER, description: '1 to 15000 ms' },
    sustainPct: { type: Type.NUMBER, description: '0 to 100 percent' },
    releaseMs: { type: Type.NUMBER, description: '5 to 15000 ms' },
    attackCurve: { type: Type.NUMBER, description: '-100 to 100' },
    decayCurve: { type: Type.NUMBER, description: '-100 to 100' },
  },
  required: [
    'id',
    'role',
    'attackMs',
    'holdMs',
    'decayMs',
    'sustainPct',
    'releaseMs',
    'attackCurve',
    'decayCurve',
  ],
};

const serum2PatchSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Evocative synth patch name' },
    category: {
      type: Type.STRING,
      description: 'One of: Lead, Bass, Growl, Pluck, Pad, Reese, Acid, Keys, Arp, FX',
    },
    vibeTags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 concise sound vibe tags',
    },
    artistReference: {
      type: Type.STRING,
      description: 'Artist or genre sonic inspiration, or "Original Design"',
    },
    bpm: { type: Type.INTEGER, description: 'Suggested BPM between 70 and 176' },
    keyNote: { type: Type.STRING, description: 'Suggested audition key/register e.g. F1, C3, G#2' },
    description: {
      type: Type.STRING,
      description: 'Detailed sound-design explanation and dial-in tips (2-3 sentences)',
    },
    oscA: oscillatorSchema,
    oscB: oscillatorSchema,
    oscC: oscillatorSchema,
    sub: {
      type: Type.OBJECT,
      properties: {
        enabled: { type: Type.BOOLEAN },
        shape: {
          type: Type.STRING,
          description: 'One of: Sine, Triangle, Saw, Square, Pulse 25%, Rounded Square',
        },
        octave: { type: Type.INTEGER, description: '-4 to +2' },
        level: { type: Type.NUMBER, description: '0 to 100' },
        pan: { type: Type.INTEGER, description: '-100 to +100' },
        directOut: { type: Type.BOOLEAN },
      },
      required: ['enabled', 'shape', 'octave', 'level', 'pan', 'directOut'],
    },
    noise: {
      type: Type.OBJECT,
      properties: {
        enabled: { type: Type.BOOLEAN },
        sampleType: { type: Type.STRING, description: 'Authentic Serum noise name e.g. BrightWhite, J106 Chorus, Vinyl Crackle' },
        pitch: { type: Type.NUMBER, description: '0 to 100' },
        level: { type: Type.NUMBER, description: '0 to 100' },
        pan: { type: Type.INTEGER, description: '-100 to +100' },
        oneShot: { type: Type.BOOLEAN },
        keyTrack: { type: Type.BOOLEAN },
      },
      required: ['enabled', 'sampleType', 'pitch', 'level', 'pan', 'oneShot', 'keyTrack'],
    },
    filterRouting: {
      type: Type.STRING,
      description: 'Either "Serial (F1 -> F2)" or "Parallel"',
    },
    filter1: filterSchema,
    filter2: filterSchema,
    env1: envelopeSchema,
    env2: envelopeSchema,
    lfos: {
      type: Type.ARRAY,
      description: 'Exactly 4 LFO objects for LFO 1 through LFO 4',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'LFO 1, LFO 2, LFO 3, or LFO 4' },
          shape: { type: Type.STRING },
          rate: { type: Type.STRING, description: 'e.g. 1/4, 1/8, 1/8T, 1/16, 2 Bars, 1.8 Hz' },
          mode: { type: Type.STRING, description: 'One of: Trigger, Envelope, Off (Free)' },
          targetSummary: { type: Type.STRING },
          points: {
            type: Type.ARRAY,
            description: '6 to 10 control points forming the LFO curve where x is 0..100 and y is 0..100',
            items: {
              type: Type.OBJECT,
              properties: {
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER },
              },
              required: ['x', 'y'],
            },
          },
        },
        required: ['id', 'shape', 'rate', 'mode', 'targetSummary', 'points'],
      },
    },
    modMatrix: {
      type: Type.ARRAY,
      description: '4 to 8 modulation matrix assignments',
      items: {
        type: Type.OBJECT,
        properties: {
          source: { type: Type.STRING },
          destination: { type: Type.STRING },
          amount: { type: Type.NUMBER, description: '-100 to 100' },
          bipolar: { type: Type.BOOLEAN },
          auxSource: { type: Type.STRING },
        },
        required: ['source', 'destination', 'amount', 'bipolar', 'auxSource'],
      },
    },
    macros: {
      type: Type.ARRAY,
      description: 'Exactly 4 macro controls (index 1 to 4)',
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER },
          name: { type: Type.STRING },
          value: { type: Type.NUMBER, description: '0 to 100' },
          sweetSpot: { type: Type.STRING, description: 'e.g. 35% - 70%' },
          description: { type: Type.STRING },
        },
        required: ['index', 'name', 'value', 'sweetSpot', 'description'],
      },
    },
    fxRack: {
      type: Type.ARRAY,
      description: 'Ordered FX signal chain with 5 to 8 Serum 2 FX modules',
      items: {
        type: Type.OBJECT,
        properties: {
          module: {
            type: Type.STRING,
            description:
              'One of: Hyper/Dimension, Distortion, Chorus, Flanger, Phaser, Delay, Reverb, Compressor (OTT), EQ, Filter, Bode Shifter',
          },
          enabled: { type: Type.BOOLEAN },
          mix: { type: Type.NUMBER, description: '0 to 100' },
          params: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                value: { type: Type.STRING },
              },
              required: ['label', 'value'],
            },
          },
        },
        required: ['module', 'enabled', 'mix', 'params'],
      },
    },
  },
  required: [
    'name',
    'category',
    'vibeTags',
    'artistReference',
    'bpm',
    'keyNote',
    'description',
    'oscA',
    'oscB',
    'oscC',
    'sub',
    'noise',
    'filterRouting',
    'filter1',
    'filter2',
    'env1',
    'env2',
    'lfos',
    'modMatrix',
    'macros',
    'fxRack',
  ],
};

const SYSTEM_INSTRUCTION = `You are an elite sound designer and Xfer Serum 2 synthesizer architect.
Design authentic, production-ready, dial-in-ready Xfer Serum 2 synthesizer patches from natural language descriptions.
Use real Serum 2 architecture:
- 3 Main Oscillators (A, B, C) supporting modes: Wavetable, Multisample, Sample, Granular, and Spectral.
- Authentic wavetable names (e.g. Basic Shapes, Monster 4, ICanHasKick, Digital Hypertable, Analog_BD_Sin, Squelchy_Formant, Reese_Fat, Granular_Tape_Choir, Spectral_Harmonic_Glass) and realistic Warp modes (FM (from B), FM (from A), Sync, Bend +/-, PD, Asym +, Mirror, Remap).
- Sub Oscillator with Direct Out option for clean sub-bass weight on bass/growl/reese patches.
- Noise Oscillator with authentic Serum noise samples (BrightWhite, J106 Chorus, Vinyl Crackle, Air_Can_Top, Tape_Hiss_Warm, ARP_Pink).
- Dual Filter Routing (Serial or Parallel) with authentic Serum 2 filter models (MG Low 24, MG Low 12, Comb-, Comb+, Reverb, Flange, Formant I, Band 12, High 24, Notch, Allpasses), realistic Cutoff Hz, Resonance, Drive, Fat, Mix, and exact oscillator routing.
- Env 1 (Amp) and Env 2 (Modulation) with musically coherent Attack/Hold/Decay/Sustain/Release values in ms/%.
- Exactly 4 LFOs (LFO 1 through LFO 4) with 6-10 normalized control points (x: 0..100, y: 0..100) matching the described rhythm/shape (e.g. sharp dubstep ramp, triplet wobble, stepped S&H, slow pad drift).
- Coherent Modulation Matrix entries connecting LFOs, Envelopes, Macros, Velocity, Note, and ModWheel to exact synthesizer parameters.
- Exactly 4 Macro knobs (1..4) with musical names, sweet spot ranges, and concise explanations.
- Ordered FX Rack with 5-8 modules from Serum 2 (Hyper/Dimension, Distortion, Chorus, Flanger, Phaser, Delay, Reverb, Compressor (OTT), EQ, Filter, Bode Shifter) with realistic knob parameter values.
Ensure every parameter value is musically cohesive so a producer dialing these exact settings into Serum 2 gets an inspiring, mix-ready sound.`;

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or missing permissions. Check your key in AI Studio Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to generate Serum 2 patch.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const ai = getAiClient();
    res.json({ ok: true, apiKeyConfigured: Boolean(ai) });
  });

  app.post('/api/patch/generate', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Open AI Studio Settings > Secrets to set your GEMINI_API_KEY and try again.',
      });
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags.filter((t: unknown): t is string => typeof t === 'string')
      : [];

    if (!prompt && tags.length === 0) {
      return res.status(400).json({ error: 'Please enter a sound description or select quick tags.' });
    }

    const fullPrompt = `Design a complete, dial-in-ready Xfer Serum 2 synthesizer patch based on this brief:
Description: ${prompt || 'Creative modern electronic synth patch'}
Selected Tags / Style Cues: ${tags.length > 0 ? tags.join(', ') : 'None specified'}

Return a single complete Serum 2 patch specification matching the schema.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: fullPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: serum2PatchSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model returned an empty response.' });
      }

      const parsed = JSON.parse(rawText);
      const patch = {
        ...parsed,
        id: `patch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };

      return res.json({ patch });
    } catch (err) {
      console.error('Error generating Serum 2 patch:', err);
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/patch/mutate', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Open AI Studio Settings > Secrets to set your GEMINI_API_KEY and try again.',
      });
    }

    const currentPatch = req.body?.currentPatch;
    const twist = typeof req.body?.twist === 'string' ? req.body.twist.trim() : '';

    if (!currentPatch || typeof currentPatch !== 'object') {
      return res.status(400).json({ error: 'Current patch payload is required to mutate.' });
    }

    const mutatePrompt = `Take this existing Xfer Serum 2 patch and creatively mutate/evolve it into an exciting new variation${
      twist ? ` with this specific sonic direction: "${twist}"` : ' (shift harmonic character, warp modes, filter type/routing, LFO rhythm, and FX texture while keeping it musical and dial-in-ready)'
    }.

Current Patch JSON:
${JSON.stringify(currentPatch)}

Give the mutated patch a fresh name and updated parameters matching the schema.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: mutatePrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: serum2PatchSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Model returned an empty response.' });
      }

      const parsed = JSON.parse(rawText);
      const patch = {
        ...parsed,
        id: `patch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };

      return res.json({ patch });
    } catch (err) {
      console.error('Error mutating Serum 2 patch:', err);
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Serum 2 Patch Architect running at http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
