import type { InstrumentKind } from '@bb/schema';
import type { Pad } from './rhythm';

/** Real drums, recorded: see samples/README.md for where each came from (all CC0). */
type SampleKit = 'bucket' | 'double' | 'snare' | 'marching' | 'pad';
type Layer = 'soft' | 'loud';
export type Hits = Record<Pad, Record<Layer, AudioBuffer[]>>;

const KIT_OF: Record<InstrumentKind, SampleKit> = {
  none: 'bucket',
  'bucket-stack': 'bucket',
  'double-bucket': 'double',
  snare: 'snare',
  'marching-snare': 'marching',
  'practice-pad': 'pad',
};
/** Two takes of every hit, played in turn, so fast notes don't sound like a machine. */
const TAKES = [1, 2];
/** Accents are a harder hit, not the same hit turned up. */
export const layerFor = (loudness: number): Layer => (loudness >= 0.8 ? 'loud' : 'soft');

const loading = new Map<SampleKit, Promise<void>>();
const loaded = new Map<SampleKit, Hits>();

export const hitsFor = (kind: InstrumentKind) => loaded.get(KIT_OF[kind]);

export async function loadSample(ctx: BaseAudioContext, name: string): Promise<AudioBuffer> {
  const res = await fetch(new URL(`./samples/${name}.flac`, import.meta.url));
  if (!res.ok) throw new Error(`sample ${name}: ${res.status}`);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

/** Fetch and decode one drum's hits, once per page. Never rejects: without them the synth plays, and the next call tries again. */
export function loadHits(ctx: BaseAudioContext, kind: InstrumentKind): Promise<void> {
  const kit = KIT_OF[kind];
  const busy = loading.get(kit);
  if (busy) return busy;
  const layers = async (pad: Pad) => {
    const [soft, loud] = await Promise.all((['soft', 'loud'] as const).map((l) => Promise.all(TAKES.map((n) => loadSample(ctx, `${kit}-${pad}-${l}-${n}`)))));
    return { soft: soft!, loud: loud! };
  };
  const job = Promise.all([layers('low'), layers('high')]).then(
    ([low, high]) => void loaded.set(kit, { low, high }),
    () => void loading.delete(kit),
  );
  loading.set(kit, job);
  return job;
}
