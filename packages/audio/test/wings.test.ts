import { describe, expect, it } from 'vitest';
import { beats, landing, LANDING, takeoff, TAKEOFF } from '../src/wings';

const RATE = 22050;
/** Loudness in 10 ms steps. */
const envelope = (x: Float32Array) => Array.from({ length: Math.floor(x.length / (RATE / 100)) }, (_, i) => {
  const part = x.subarray((i * RATE) / 100, ((i + 1) * RATE) / 100);
  return Math.sqrt(part.reduce((s, v) => s + v * v, 0) / part.length);
});
const loudness = (x: Float32Array, from: number, to: number) => {
  const part = x.subarray(Math.round(from * RATE), Math.round(to * RATE));
  return Math.sqrt(part.reduce((s, v) => s + v * v, 0) / part.length);
};

describe('wings', () => {
  it('beat about nine times a second going up, slowing as the bird climbs', () => {
    const at = beats(TAKEOFF, 9.6, 7, 1.1);
    expect(1 / (at[1]! - at[0]!)).toBeCloseTo(9.6, 1);
    expect(1 / (at.at(-1)! - at.at(-2)!)).toBeCloseTo(7, 1);
  });

  it('a takeoff is loudest at the start, never clips, and never quite goes silent while it flies', () => {
    const x = takeoff(RATE, 0);
    expect(x.length).toBe(Math.round(RATE * TAKEOFF));
    expect(Math.max(...x.map(Math.abs))).toBeLessThanOrEqual(0.9001);
    expect(loudness(x, 0, 0.4)).toBeGreaterThan(loudness(x, 1.2, 1.7) * 3);
    const flying = envelope(x).slice(2, 60);
    expect(Math.min(...flying)).toBeGreaterThan(0.002);
  });

  it('the claps are sharp: a few loud 10 ms steps among quieter ones in the first half second', () => {
    const e = envelope(takeoff(RATE, 1)).slice(0, 50);
    const loudest = Math.max(...e);
    const sorted = [...e].sort((a, b) => a - b);
    expect(loudest).toBeGreaterThan(sorted[Math.floor(e.length / 2)]! * 2.5);
  });

  it('every take is its own bird, and the same seed is the same bird', () => {
    expect(takeoff(RATE, 2)).toEqual(takeoff(RATE, 2));
    expect(takeoff(RATE, 2)).not.toEqual(takeoff(RATE, 3));
    expect(landing(RATE, 0)).not.toEqual(landing(RATE, 1));
  });

  it('a landing comes closer: louder at the end than the start', () => {
    const x = landing(RATE, 0);
    expect(x.length).toBe(Math.round(RATE * LANDING));
    expect(loudness(x, 0.45, 0.7)).toBeGreaterThan(loudness(x, 0, 0.2) * 1.5);
  });
});
