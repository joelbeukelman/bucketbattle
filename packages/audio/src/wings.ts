/**
 * Pigeon wings, built sample by sample from how a real one sounds. No CC0 recording of one was within reach; if one turns up, a
 * buffer of it can stand in for `takeoff()` and nothing else changes. A rock pigeon taking off claps its wings together over its back on the first few beats, a sharp
 * crack that carries across a street, and every downstroke pushes air with a soft "fwup". It beats about nine times a second at
 * first and settles nearer seven as it climbs away, so the sound thins and darkens. Landing is the other way round: a few slower,
 * braking strokes with the wings swept forward, a last big one, and two small feet on the kerb.
 *
 * Pure functions on plain arrays, so tests can listen without a sound card. `StreetAudio` turns them into buffers once.
 */

/** Seconds. */
export const TAKEOFF = 1.7;
export const LANDING = 0.9;
/** Takes of each, played in turn with a little pitch and timing of their own, so a flock never sounds like one bird nine times. */
export const TAKES = 4;

/** Small, fast, repeatable: the same seed always makes the same bird. */
function random(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = 'lowpass' | 'highpass' | 'bandpass';
/** One biquad (RBJ cookbook), run over `x` in place. */
function filter(x: Float32Array, rate: number, kind: Kind, freq: number, q: number) {
  const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
  const [cos, alpha] = [Math.cos(w), Math.sin(w) / (2 * q)];
  let [b0, b1, b2] = kind === 'lowpass' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : kind === 'highpass' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2] : [alpha, 0, -alpha];
  let [a1, a2] = [-2 * cos, 1 - alpha];
  const a0 = 1 + alpha;
  [b0, b1, b2, a1, a2] = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x[i]!, y1, y];
    x[i] = y;
  }
  return x;
}

function noise(n: number, next: () => number) {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = next() * 2 - 1;
  return x;
}

/** Adds `src` times `env(t)` into `out` from sample `from`. */
function mix(out: Float32Array, src: Float32Array, from: number, rate: number, env: (t: number) => number) {
  for (let i = 0; i < src.length && from + i < out.length; i++) if (from + i >= 0) out[from + i]! += src[i]! * env(i / rate);
}

/** A clap: the two wings meeting over the back, one a hair after the other. */
function clap(rate: number, next: () => number, strength: number) {
  const n = Math.round(rate * 0.05);
  const crack = filter(noise(n, next), rate, 'bandpass', 2000 + next() * 900, 0.9);
  const body = filter(noise(n, next), rate, 'bandpass', 850 + next() * 250, 1.4);
  const out = new Float32Array(n);
  const gap = 0.0015 + next() * 0.0025;
  const hit = (t: number) => (t < 0 ? 0 : (1 - Math.exp(-t / 0.0005)) * Math.exp(-t / 0.0065));
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const e = hit(t) + hit(t - gap) * 0.6;
    out[i] = (crack[i]! * 3.2 + body[i]! * 1.6) * e * strength;
  }
  return out;
}

/** A downstroke: air pushed through feathers. Darker and rounder than the clap. `long` seconds. */
function stroke(rate: number, next: () => number, long: number, strength: number, bright: number) {
  const n = Math.round(rate * long);
  const air = filter(filter(noise(n, next), rate, 'lowpass', 750 + bright * 950, 0.7), rate, 'highpass', 120, 0.7);
  const rustle = filter(noise(n, next), rate, 'highpass', 3800, 0.7);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    // Quick to push, slower to let go.
    const e = Math.sin(Math.PI * Math.min(1, k < 0.35 ? k / 0.7 : 0.5 + (k - 0.35) / 1.3)) ** 2;
    out[i] = (air[i]! * 2 + rustle[i]! * 0.07 * bright) * e * strength;
  }
  return out;
}

function normalise(x: Float32Array, peak = 0.9) {
  let most = 0;
  for (const v of x) most = Math.max(most, Math.abs(v));
  if (most > 0) for (let i = 0; i < x.length; i++) x[i]! *= peak / most;
  return x;
}

/** Air takes the highs off a bird as it gets further away: a lowpass that closes over the take, `from` Hz to `to` Hz. */
function distance(x: Float32Array, rate: number, from: number, to: number) {
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    const k = i / x.length;
    const f = from * (to / from) ** k;
    const a = 1 - Math.exp((-2 * Math.PI * f) / rate);
    y += (x[i]! - y) * a;
    x[i] = y;
  }
  return x;
}

/** The times of each wingbeat, in seconds, starting `rate0` a second and easing to `rate1` over `over` seconds. */
export function beats(length: number, rate0: number, rate1: number, over: number, start = 0) {
  const at: number[] = [];
  for (let t = start; t < length; ) {
    at.push(t);
    const k = Math.min(1, t / over);
    t += 1 / (rate0 + (rate1 - rate0) * k);
  }
  return at;
}

/** One pigeon going up. Mono, `rate` samples a second. */
export function takeoff(rate: number, seed: number): Float32Array {
  const next = random(seed + 1);
  const out = new Float32Array(Math.round(rate * TAKEOFF));
  const speed = 0.92 + next() * 0.16;
  const claps = 3 + Math.floor(next() * 3);
  beats(TAKEOFF, 9.6 * speed, 7 * speed, 1.1, next() * 0.02).forEach((t, i, all) => {
    const period = (all[i + 1] ?? t + 0.14) - t;
    // Away it goes: each beat a little further off.
    const near = 1 / (1 + (t / 0.55) ** 2);
    if (i < claps) mix(out, clap(rate, next, (1 - i / (claps + 1)) * (0.85 + next() * 0.3)), Math.round(t * rate), rate, () => 1);
    // Each stroke runs into the next, as air does: there is never quite silence while it flies.
    mix(out, stroke(rate, next, period * 1.1, near * (0.7 + next() * 0.3), 1 - t / TAKEOFF), Math.round((t + period * 0.12) * rate), rate, () => 1);
  });
  // The whole take moves away: quieter as well as darker.
  for (let i = 0; i < out.length; i++) out[i]! *= 1 / (1 + ((i / rate) / 0.9) ** 2);
  return normalise(distance(out, rate, 11000, 2600));
}

/** One pigeon coming down: braking strokes, one big flare, two feet. */
export function landing(rate: number, seed: number): Float32Array {
  const next = random(seed + 101);
  const out = new Float32Array(Math.round(rate * LANDING));
  const at = beats(0.58, 7.5 + next(), 5.5 + next(), 0.5, 0.02);
  at.forEach((t, i) => {
    const period = (at[i + 1] ?? t + 0.18) - t;
    // Coming closer, and each stroke pushes harder against the air.
    const near = 0.35 + 0.65 * (t / 0.58);
    const flare = i === at.length - 1 ? 1.5 : 1;
    mix(out, stroke(rate, next, period * 1.05 * flare, near * flare * (0.75 + next() * 0.25), 0.4 + 0.6 * (t / 0.58)), Math.round(t * rate), rate, () => 1);
  });
  // Feet: two small knocks of claw on stone.
  const down = (at.at(-1) ?? 0.5) + 0.09;
  for (const [t, loud] of [[down, 0.35], [down + 0.045 + next() * 0.03, 0.22]] as const) {
    const tick = filter(noise(Math.round(rate * 0.02), next), rate, 'bandpass', 3200 + next() * 1500, 2.2);
    mix(out, tick, Math.round(t * rate), rate, (s) => loud * Math.exp(-s / 0.003));
  }
  return normalise(distance(out, rate, 4500, 9000), 0.8);
}
