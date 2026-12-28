import { loadSample } from './samples';

/**
 * Recorded sounds that aren't drums (samples/README.md, all CC0): a pair of sticks clicked together, and footsteps on hard ground
 * (pavement, road, courts) and soft ground (grass, sand). Several takes of each, played in turn with a little give, so no two match.
 */
export type Foley = 'stick-soft' | 'stick-loud' | 'step-hard' | 'step-soft';
const TAKES: Record<Foley, number> = { 'stick-soft': 2, 'stick-loud': 2, 'step-hard': 5, 'step-soft': 5 };

export interface FoleyPlayer {
  /** Fetch and decode a set once. Never rejects: until it is in, `play` is silent for that set and says so by returning false. */
  load(set: Foley): Promise<void>;
  /** One take at `at` on the context's clock. `rate` above 1 is higher and shorter. False if the set isn't loaded yet. */
  play(set: Foley, at: number, gain: number, rate?: number, out?: AudioNode): boolean;
}

export function createFoley(ctx: BaseAudioContext, out: AudioNode): FoleyPlayer {
  const loaded = new Map<Foley, AudioBuffer[]>();
  const loading = new Map<Foley, Promise<void>>();
  const turn = new Map<Foley, number>();
  return {
    load(set) {
      const busy = loading.get(set);
      if (busy) return busy;
      const job = Promise.all(Array.from({ length: TAKES[set] }, (_, i) => loadSample(ctx, `${set}-${i + 1}`))).then(
        (takes) => void loaded.set(set, takes),
        () => void loading.delete(set),
      );
      loading.set(set, job);
      return job;
    },
    play(set, at, gain, rate = 1, to = out) {
      const takes = loaded.get(set);
      if (!takes?.length) return false;
      // In turn, but never the same take twice running even after a reload: start somewhere random.
      const n = turn.get(set) ?? Math.floor(Math.random() * takes.length);
      turn.set(set, n + 1 + (takes.length > 2 && Math.random() < 0.3 ? 1 : 0));
      const src = ctx.createBufferSource();
      src.buffer = takes[n % takes.length]!;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g).connect(to);
      src.start(Math.max(at, ctx.currentTime));
      return true;
    },
  };
}
