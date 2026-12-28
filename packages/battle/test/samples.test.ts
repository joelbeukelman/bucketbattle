import { readdirSync, readFileSync } from 'node:fs';
import { BackingDef, BackingVoice, InstrumentKind, voicesOf } from '@bb/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hitsFor, layerFor, loadHits } from '../src/samples';

const backings = JSON.parse(readFileSync(new URL('../../../assets/data/rudiments/backing.json', import.meta.url), 'utf8'));
const dir = new URL('../src/samples/', import.meta.url);
const ctx = { decodeAudioData: async () => ({}) } as unknown as BaseAudioContext;
afterEach(() => vi.unstubAllGlobals());

describe('drum samples', () => {
  it('falls back when a file is missing, then loads on the next try', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404 }));
    await loadHits(ctx, 'snare');
    expect(hitsFor('snare')).toBeUndefined();
    vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }));
    await loadHits(ctx, 'snare');
    expect(hitsFor('snare')!.low.loud).toHaveLength(2);
  });

  it('asks only for files that exist, and uses every one', async () => {
    const asked = new Set<string>();
    vi.resetModules();
    const fresh = await import('../src/samples');
    vi.stubGlobal('fetch', async (u: URL) => {
      asked.add(String(u).split('/').pop()!);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(0) };
    });
    for (const k of InstrumentKind.options) await fresh.loadHits(ctx, k);
    await (await import('../src/band')).loadBand(ctx, BackingVoice.options);
    const foley = (await import('../src/foley')).createFoley(ctx, {} as AudioNode);
    for (const set of ['stick-soft', 'stick-loud', 'step-hard', 'step-soft'] as const) await foley.load(set);
    expect([...asked].sort()).toEqual(readdirSync(dir).filter((f) => f.endsWith('.flac')).sort());
  });

  it('stays small enough for a phone', () => {
    const size = (start: string) => readdirSync(dir).reduce((n, f) => n + (f.startsWith(start) ? readFileSync(new URL(f, dir)).length : 0), 0);
    // A player only fetches the lesson's own drum and band.
    const drum = Math.max(...['bucket', 'double', 'snare', 'pad', 'marching'].map((k) => size(`${k}-`)));
    for (const b of BackingDef.array().parse(backings)) expect(drum + voicesOf(b).reduce((n, v) => n + size(`${v}-`), 0), b.id).toBeLessThan(500_000);
    // Sticks and footsteps (foley.ts) load on the street, not in a battle: kept apart, and small.
    const foley = size('stick-') + size('step-');
    expect(foley).toBeLessThan(200_000);
    expect(size('') - foley).toBeLessThan(2_000_000);
  });

  it('plays accents from the hard hits', () => {
    expect([0.3, 0.35, 0.6, 1].map(layerFor)).toEqual(['soft', 'soft', 'soft', 'loud']);
  });
});
