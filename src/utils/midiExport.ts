import type { Serum2Patch } from '../types/serum2';

export interface MidiNoteEvent {
  pitch: number; // 0-127
  startTick: number;
  durationTicks: number;
  velocity: number; // 1-127
}

const PPQ = 480; // Ticks per quarter note

const NOTE_BASE_MAP: Record<string, number> = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
};

export function parseKeyNoteToMidi(keyNote: string, fallbackOctave = 3): number {
  const match = keyNote.trim().toUpperCase().match(/^([A-G][#B]?)(-?\d)?/);
  if (!match) return 12 * (fallbackOctave + 1); // C3 = 48
  const noteName = match[1];
  const octave = match[2] !== undefined ? Number(match[2]) : fallbackOctave;
  const semitone = NOTE_BASE_MAP[noteName] ?? 0;
  const midi = (octave + 1) * 12 + semitone;
  return Math.max(24, Math.min(84, midi));
}

function isDarkOrMinorPatch(patch: Serum2Patch): boolean {
  const text = `${patch.category} ${patch.vibeTags.join(' ')} ${patch.artistReference} ${patch.description}`.toLowerCase();
  const brightHints = ['lush', 'dreamy', 'porter', 'euphoric', 'bright', 'uplifting', 'flume'];
  const darkHints = ['dark', 'aggressive', 'metallic', 'gritty', 'skrillex', 'noisia', 'burial', 'subtronics', 'growl', 'reese', 'acid', 'riddim'];

  let score = 0;
  darkHints.forEach((w) => {
    if (text.includes(w)) score -= 1;
  });
  brightHints.forEach((w) => {
    if (text.includes(w)) score += 1;
  });

  if (['Growl', 'Reese', 'Acid', 'Bass'].includes(patch.category)) {
    return score <= 1;
  }
  return score < 0;
}

export function buildTailoredMidiPattern(patch: Serum2Patch): MidiNoteEvent[] {
  const cat = patch.category.toLowerCase();
  const isMinor = isDarkOrMinorPatch(patch);
  const rawRoot = parseKeyNoteToMidi(patch.keyNote, ['bass', 'growl', 'reese', 'acid'].includes(cat) ? 1 : 3);

  const step16 = PPQ / 4; // 120 ticks
  const step8 = PPQ / 2; // 240 ticks
  const beat = PPQ; // 480 ticks
  const bar = PPQ * 4; // 1920 ticks

  const notes: MidiNoteEvent[] = [];

  // Keep bass registers low (F1..E2 -> 29..40) and melodic/chord registers mid (C3..B4 -> 48..71)
  const bassRoot = rawRoot > 43 ? rawRoot - 12 * Math.ceil((rawRoot - 43) / 12) : Math.max(28, rawRoot);
  const midRoot = rawRoot < 48 ? rawRoot + 12 * Math.ceil((48 - rawRoot) / 12) : Math.min(64, rawRoot);

  if (cat === 'growl' || cat === 'bass' || cat === 'reese') {
    // Syncopated 4-bar bass / riddim / neuro groove
    const s = isMinor ? [0, 1, 3, 5, 7, 8, 10, 12] : [0, 2, 4, 5, 7, 9, 11, 12];
    const hits =
      cat === 'reese'
        ? [
            { t: 0, dur: beat * 3.5, deg: 0, vel: 112 },
            { t: beat * 3.5, dur: step8, deg: 2, vel: 96 },
            { t: bar, dur: beat * 3, deg: 5, vel: 110 },
            { t: bar + beat * 3, dur: beat, deg: 4, vel: 100 },
            { t: bar * 2, dur: beat * 3.5, deg: 1, vel: 114 },
            { t: bar * 2 + beat * 3.5, dur: step8, deg: 3, vel: 98 },
            { t: bar * 3, dur: beat * 2.5, deg: 6, vel: 108 },
            { t: bar * 3 + beat * 2.5, dur: step8 * 3, deg: 7, vel: 118 },
          ]
        : [
            // Call-and-response Serum growl / bass pattern
            { t: 0, dur: beat * 1.5, deg: 0, vel: 118 },
            { t: beat * 1.5, dur: step8, deg: 7, vel: 105 },
            { t: beat * 2.5, dur: beat, deg: 0, vel: 115 },
            { t: beat * 3.5, dur: step8, deg: 2, vel: 100 },

            { t: bar, dur: beat * 1.5, deg: 0, vel: 118 },
            { t: bar + beat * 2, dur: step8 * 1.5, deg: 3, vel: 108 },
            { t: bar + beat * 3, dur: step8, deg: 2, vel: 104 },
            { t: bar + beat * 3.5, dur: step8, deg: 1, vel: 112 },

            { t: bar * 2, dur: beat * 1.5, deg: 0, vel: 120 },
            { t: bar * 2 + beat * 1.5, dur: step8, deg: 7, vel: 108 },
            { t: bar * 2 + beat * 2.5, dur: beat, deg: 5, vel: 112 },
            { t: bar * 2 + beat * 3.5, dur: step8, deg: 4, vel: 102 },

            { t: bar * 3, dur: beat, deg: 2, vel: 114 },
            { t: bar * 3 + beat * 1.5, dur: step8, deg: 3, vel: 106 },
            { t: bar * 3 + beat * 2.5, dur: step8, deg: 4, vel: 110 },
            { t: bar * 3 + beat * 3, dur: step16 * 2, deg: 7, vel: 122 },
          ];

    hits.forEach((h) => {
      notes.push({
        pitch: bassRoot + (s[h.deg] ?? 0),
        startTick: h.t,
        durationTicks: h.dur,
        velocity: h.vel,
      });
    });
    return notes;
  }

  if (cat === 'acid') {
    // Classic 16-step accented 303 pattern across 2 bars repeated with variation
    const patternA = [0, -1, 12, 0, 7, -1, 10, 0, 3, 0, 12, -1, 7, 10, 12, 15];
    const patternB = [0, 12, 0, -1, 7, 10, 12, 0, 5, -1, 12, 7, 3, 5, 7, 10];
    for (let b = 0; b < 4; b++) {
      const seq = b % 2 === 0 ? patternA : patternB;
      seq.forEach((offset, idx) => {
        if (offset < 0) return;
        const accented = idx % 4 === 0 || offset >= 12;
        notes.push({
          pitch: bassRoot + offset,
          startTick: b * bar + idx * step16,
          durationTicks: accented ? step16 * 1.15 : step16 * 0.75,
          velocity: accented ? 120 : 84,
        });
      });
    }
    return notes;
  }

  // Chord progressions for Pad, Keys, Pluck, Arp, FX
  const minorChords = [
    [0, 3, 7, 10, 14], // m9
    [-4, 0, 3, 7, 10], // bVImaj9-ish voicing
    [-2, 2, 5, 10, 14], // bVII6/9
    [-5, -2, 2, 5, 10], // iv9
  ];
  const majorChords = [
    [0, 4, 7, 11, 14], // maj9
    [-3, 0, 4, 7, 11], // vi9
    [-7, -3, 0, 4, 9], // IVmaj9
    [-5, -1, 2, 7, 11], // V6/9
  ];
  const chords = isMinor ? minorChords : majorChords;

  if (cat === 'pad' || cat === 'keys' || cat === 'fx') {
    chords.forEach((voicing, barIdx) => {
      voicing.forEach((semi, voiceIdx) => {
        notes.push({
          pitch: midRoot + semi,
          startTick: barIdx * bar + (cat === 'keys' ? voiceIdx * 18 : 0),
          durationTicks: bar - 40,
          velocity: 88 - voiceIdx * 4,
        });
      });
    });
    return notes;
  }

  if (cat === 'pluck') {
    // Progressive house rhythmic chord pluck (dotted 8th + 8th pulse)
    const pulseOffsets = [0, step16 * 3, step16 * 6, step16 * 8, step16 * 11, step16 * 14];
    chords.forEach((voicing, barIdx) => {
      pulseOffsets.forEach((offset, pIdx) => {
        const chordSlice = voicing.slice(0, 4);
        chordSlice.forEach((semi) => {
          notes.push({
            pitch: midRoot + semi,
            startTick: barIdx * bar + offset,
            durationTicks: step16 * 1.4,
            velocity: pIdx === 0 ? 112 : 90 + (pIdx % 2) * 10,
          });
        });
      });
    });
    return notes;
  }

  if (cat === 'arp') {
    // 16th-note rolling arpeggio across 2 octaves
    chords.forEach((voicing, barIdx) => {
      const arpPool = [
        voicing[0],
        voicing[1],
        voicing[2],
        voicing[3],
        voicing[0] + 12,
        voicing[2] + 12,
        voicing[3],
        voicing[1],
      ];
      for (let step = 0; step < 16; step++) {
        const semi = arpPool[step % arpPool.length];
        notes.push({
          pitch: midRoot + semi,
          startTick: barIdx * bar + step * step16,
          durationTicks: step16 * 0.85,
          velocity: step % 4 === 0 ? 112 : 88,
        });
      }
    });
    return notes;
  }

  // Lead: expressive 4-bar melodic hook
  const scale = isMinor ? [0, 2, 3, 5, 7, 8, 10, 12, 14, 15] : [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  const melody = [
    { t: 0, dur: beat * 1.5, deg: 4, vel: 112 },
    { t: beat * 1.5, dur: step8, deg: 5, vel: 102 },
    { t: beat * 2, dur: beat, deg: 7, vel: 116 },
    { t: beat * 3, dur: step8, deg: 6, vel: 104 },
    { t: beat * 3.5, dur: step8, deg: 4, vel: 98 },

    { t: bar, dur: beat * 2, deg: 2, vel: 108 },
    { t: bar + beat * 2, dur: step8, deg: 3, vel: 100 },
    { t: bar + beat * 2.5, dur: beat * 1.5, deg: 4, vel: 110 },

    { t: bar * 2, dur: beat * 1.5, deg: 7, vel: 118 },
    { t: bar * 2 + beat * 1.5, dur: step8, deg: 8, vel: 112 },
    { t: bar * 2 + beat * 2, dur: beat, deg: 9, vel: 120 },
    { t: bar * 2 + beat * 3, dur: beat, deg: 7, vel: 110 },

    { t: bar * 3, dur: beat, deg: 5, vel: 108 },
    { t: bar * 3 + beat, dur: beat, deg: 4, vel: 104 },
    { t: bar * 3 + beat * 2, dur: beat * 1.75, deg: 2, vel: 106 },
  ];

  melody.forEach((m) => {
    notes.push({
      pitch: midRoot + (scale[m.deg] ?? 0),
      startTick: m.t,
      durationTicks: m.dur,
      velocity: m.vel,
    });
  });

  return notes;
}

function encodeVlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function uint32BE(val: number): number[] {
  return [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
}

function uint16BE(val: number): number[] {
  return [(val >>> 8) & 0xff, val & 0xff];
}

export function encodeMidiFile(patch: Serum2Patch): Uint8Array {
  const bpm = Math.max(40, Math.min(240, Math.round(patch.bpm || 128)));
  const microsecondsPerBeat = Math.round(60_000_000 / bpm);
  const trackNameBytes = Array.from(
    new TextEncoder().encode(`${patch.name} (${patch.category})`.slice(0, 64))
  );

  const notes = buildTailoredMidiPattern(patch);

  interface RawMidiEvent {
    tick: number;
    order: number; // 0 = noteOff, 1 = noteOn
    bytes: number[];
  }

  const events: RawMidiEvent[] = [];
  notes.forEach((n) => {
    const pitch = Math.max(0, Math.min(127, Math.round(n.pitch)));
    const vel = Math.max(1, Math.min(127, Math.round(n.velocity)));
    const start = Math.max(0, Math.round(n.startTick));
    const end = Math.max(start + 15, Math.round(n.startTick + n.durationTicks));

    events.push({ tick: start, order: 1, bytes: [0x90, pitch, vel] });
    events.push({ tick: end, order: 0, bytes: [0x80, pitch, 0x00] });
  });

  events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.order - b.order));

  const trackData: number[] = [];

  // Track Name Meta Event
  trackData.push(0x00, 0xff, 0x03, ...encodeVlq(trackNameBytes.length), ...trackNameBytes);

  // Set Tempo Meta Event
  trackData.push(
    0x00,
    0xff,
    0x51,
    0x03,
    (microsecondsPerBeat >>> 16) & 0xff,
    (microsecondsPerBeat >>> 8) & 0xff,
    microsecondsPerBeat & 0xff
  );

  // Time Signature 4/4
  trackData.push(0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);

  let lastTick = 0;
  events.forEach((ev) => {
    const delta = Math.max(0, ev.tick - lastTick);
    lastTick = ev.tick;
    trackData.push(...encodeVlq(delta), ...ev.bytes);
  });

  // End of Track Meta Event
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  const headerChunk = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    ...uint32BE(6),
    ...uint16BE(0), // Format 0
    ...uint16BE(1), // 1 Track
    ...uint16BE(PPQ),
  ];

  const trackChunk = [
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    ...uint32BE(trackData.length),
    ...trackData,
  ];

  return new Uint8Array([...headerChunk, ...trackChunk]);
}

export function downloadPatchMidi(patch: Serum2Patch) {
  const bytes = encodeMidiFile(patch);
  const slug = patch.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'serum2-pattern'}.mid`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
