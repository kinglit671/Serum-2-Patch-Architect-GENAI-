import type { Serum2Patch } from '../types/serum2';

export function patchToMarkdown(patch: Serum2Patch): string {
  const oscLines = [patch.oscA, patch.oscB, patch.oscC]
    .map((osc) => {
      if (!osc.enabled) {
        return `- **OSC ${osc.id}**: OFF`;
      }
      return `- **OSC ${osc.id} [${osc.mode}]**: \`${osc.sourceName}\` | WT Pos: ${osc.wtPosition}% | Pitch: ${osc.octave >= 0 ? '+' : ''}${osc.octave} Oct, ${osc.semitone >= 0 ? '+' : ''}${osc.semitone} Semi, ${osc.fine >= 0 ? '+' : ''}${osc.fine}ct | Unison: ${osc.unisonVoices}v (Detune ${osc.detune}%, Blend ${osc.blend}%) | Warp: ${osc.warpMode} (${osc.warpAmount}%) | Level: ${osc.level}% | Pan: ${osc.pan}`;
    })
    .join('\n');

  const filterLines = [patch.filter1, patch.filter2]
    .map((f) => {
      if (!f.enabled) {
        return `- **Filter ${f.id}**: OFF`;
      }
      return `- **Filter ${f.id} (${f.type})**: Cutoff ${f.cutoffHz} Hz | Res ${f.resonance}% | Drive ${f.drive}% | Fat ${f.fat}% | Mix ${f.mix}% | KeyTrack: ${f.keyTrack ? 'ON' : 'OFF'} | Routing: [${f.oscRouting.join(', ')}]`;
    })
    .join('\n');

  const lfoLines = patch.lfos
    .map((l) => `- **${l.id}** (${l.shape} @ ${l.rate}, ${l.mode}): ${l.targetSummary}`)
    .join('\n');

  const matrixLines = patch.modMatrix
    .map(
      (m) =>
        `| ${m.source} | ${m.destination} | ${m.amount > 0 ? `+${m.amount}` : m.amount}% | ${m.bipolar ? '<->' : '->'} | ${m.auxSource || 'None'} |`
    )
    .join('\n');

  const macroLines = patch.macros
    .map((m) => `- **Macro ${m.index} — ${m.name}** (${m.value}%, Sweet Spot: ${m.sweetSpot}): ${m.description}`)
    .join('\n');

  const fxLines = patch.fxRack
    .map((fx, i) => {
      const params = fx.params.map((p) => `${p.label}: ${p.value}`).join(', ');
      return `${i + 1}. **${fx.module}** [${fx.enabled ? 'ACTIVE' : 'BYPASS'}] (Mix: ${fx.mix}%) — ${params}`;
    })
    .join('\n');

  return `# ${patch.name} — Xfer Serum 2 Patch Recipe
**Category:** ${patch.category} | **Vibes:** ${patch.vibeTags.join(', ')} | **Inspiration:** ${patch.artistReference} | **BPM:** ${patch.bpm} | **Audition Key:** ${patch.keyNote}

> ${patch.description}

## Oscillators
${oscLines}
- **Sub Osc**: ${patch.sub.enabled ? `${patch.sub.shape} | Oct ${patch.sub.octave} | Level ${patch.sub.level}% | Direct Out: ${patch.sub.directOut ? 'ON' : 'OFF'}` : 'OFF'}
- **Noise Osc**: ${patch.noise.enabled ? `${patch.noise.sampleType} | Pitch ${patch.noise.pitch}% | Level ${patch.noise.level}% | One-Shot: ${patch.noise.oneShot ? 'ON' : 'OFF'}` : 'OFF'}

## Filters (${patch.filterRouting})
${filterLines}

## Envelopes
- **${patch.env1.id} (${patch.env1.role})**: A ${patch.env1.attackMs}ms / H ${patch.env1.holdMs}ms / D ${patch.env1.decayMs}ms / S ${patch.env1.sustainPct}% / R ${patch.env1.releaseMs}ms
- **${patch.env2.id} (${patch.env2.role})**: A ${patch.env2.attackMs}ms / H ${patch.env2.holdMs}ms / D ${patch.env2.decayMs}ms / S ${patch.env2.sustainPct}% / R ${patch.env2.releaseMs}ms

## LFOs
${lfoLines}

## Modulation Matrix
| Source | Destination | Amount | Polarity | Aux |
| --- | --- | --- | --- | --- |
${matrixLines}

## Macro Controls
${macroLines}

## FX Signal Chain
${fxLines}
`;
}

export function downloadPatchJson(patch: Serum2Patch) {
  const slug = patch.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const blob = new Blob([JSON.stringify(patch, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'serum2-patch'}.serum2.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
