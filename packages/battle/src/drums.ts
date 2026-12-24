import type { BackingVoice, InstrumentKind } from '@bb/schema';
import { loadBand, playNote } from './band';
import type { Pad } from './rhythm';
import { hitsFor, layerFor, loadHits } from './samples';

/** A struck drum: a pitched body that drops as it rings, plus a burst of filtered noise for the stick, skin or wires. */
interface Voice {
  from: number;
  to: number;
  ring: number;
  body: number;
  noise: number;
  noiseHz: number;
  noiseRing: number;
}
const v = (from: number, to: number, ring: number, body: number, noise: number, noiseHz: number, noiseRing: number): Voice => ({ from, to, ring, body, noise, noiseHz, noiseRing });

const BUCKET = { low: v(170, 72, 0.22, 0.9, 0.25, 900, 0.03), high: v(520, 330, 0.09, 0.45, 0.5, 2600, 0.05) };
const SNARE = { low: v(150, 95, 0.2, 0.9, 0.18, 1200, 0.05), high: v(240, 180, 0.1, 0.4, 0.75, 4200, 0.16) };
const KITS: Record<InstrumentKind, Record<Pad, Voice>> = {
  none: BUCKET,
  'bucket-stack': BUCKET,
  'double-bucket': { low: v(130, 48, 0.28, 1, 0.3, 700, 0.03), high: v(430, 260, 0.1, 0.5, 0.6, 2200, 0.06) },
  snare: SNARE,
  'marching-snare': { low: v(190, 120, 0.16, 0.8, 0.3, 1800, 0.05), high: v(330, 260, 0.06, 0.35, 0.85, 5600, 0.12) },
  'practice-pad': { low: v(260, 170, 0.07, 0.7, 0.3, 1500, 0.02), high: v(620, 480, 0.04, 0.4, 0.55, 3800, 0.025) },
};

/** The drum sounds alone, on somebody else's audio context: the street plays the same drums as the battle. */
export interface DrumKit {
  /** `rate` bends a recording's pitch: 1 as recorded. */
  hit: (kit: InstrumentKind, pad: Pad, at?: number, loudness?: number, rate?: number) => void;
  click: (at: number, accent: boolean) => void;
  /** Get these drums' recordings ready before playing them. Waits a moment at most: until they arrive the synth plays. */
  load: (...kits: InstrumentKind[]) => Promise<void>;
}

const LOAD_WAIT_MS = 1500;
const soon = (job: Promise<unknown>) => Promise.race([job, new Promise((r) => setTimeout(r, LOAD_WAIT_MS))]).then(() => {});

export interface Drums extends DrumKit {
  /** A note of the backing, `length` seconds long. */
  note: (voice: BackingVoice, midi: number, at: number, length: number) => void;
  /** Get these players' notes ready. Waits as long as `load` does. */
  loadBand: (voices: readonly BackingVoice[]) => Promise<void>;
  /** What the player hears right now, in seconds on the audio clock. */
  now: () => number;
  /** What is being played right now, before it reaches the speaker. Queue sound by this one. */
  clock: () => number;
  setMuted: (muted: boolean) => void;
  pause: () => void;
  resume: () => Promise<void>;
  close: () => void;
}

/** Plays the recorded drums, or a synthesised stand-in while they load or if they can't. */
export function createKit(ctx: AudioContext, out: AudioNode): DrumKit {
  const noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const envelope = (at: number, level: number, ring: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + ring);
    g.connect(out);
    return g;
  };
  const tone = (type: OscillatorType, from: number, to: number, at: number, level: number, ring: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + ring * 0.6);
    o.connect(envelope(at, level, ring));
    o.start(at);
    o.stop(at + ring);
  };

  const turn: Record<Pad, number> = { low: 0, high: 0 };
  return {
    load: (...kits) => soon(Promise.all(kits.map((k) => loadHits(ctx, k)))),
    hit(kit, pad, at = ctx.currentTime, loudness = 1, rate = 1) {
      const takes = hitsFor(kit)?.[pad][layerFor(loudness)];
      if (takes) {
        const s = ctx.createBufferSource();
        s.buffer = takes[turn[pad]++ % takes.length]!;
        s.playbackRate.value = rate;
        const g = ctx.createGain();
        g.gain.value = loudness;
        s.connect(g).connect(out);
        s.start(at);
        return;
      }
      void loadHits(ctx, kit);
      const k = KITS[kit][pad];
      tone('triangle', k.from, k.to, at, k.body * loudness, k.ring);
      const n = ctx.createBufferSource();
      n.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = k.noiseHz;
      f.Q.value = 0.7;
      n.connect(f).connect(envelope(at, k.noise * loudness, k.noiseRing));
      n.start(at, Math.random() * 0.2, k.noiseRing);
    },
    // A wood block, not a beep: it has to sit among recorded drums, and still be heard on every beat.
    click: (at, accent) => tone('triangle', accent ? 1700 : 1250, accent ? 1500 : 1100, at, accent ? 0.2 : 0.13, 0.045),
  };
}

/** Call from a tap or key press: browsers keep audio off until then. */
export function createDrums(muted = false): Drums {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const out = ctx.createDynamicsCompressor();
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  out.connect(master).connect(ctx.destination);
  // The audio clock moves in steps, a whole buffer at a time. Follow it with the page's own even one, so a tap isn't judged by a stale step.
  let ahead: number | null = null;
  const now = () => {
    const heard = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
    if (ctx.state !== 'running') {
      ahead = null;
      return heard;
    }
    const wall = performance.now() / 1000;
    const off = heard - wall;
    ahead = ahead === null || Math.abs(off - ahead) > 0.1 ? off : ahead + (off - ahead) * 0.1;
    return wall + ahead;
  };
  return {
    ...createKit(ctx, out),
    note: (voice, midi, at, length) => playNote(ctx, out, voice, midi, at, length),
    loadBand: (voices) => soon(loadBand(ctx, voices)),
    now,
    clock: () => ctx.currentTime,
    setMuted: (m) => void master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.02),
    pause: () => void ctx.suspend(),
    resume: () => ctx.resume(),
    close: () => void ctx.close(),
  };
}
