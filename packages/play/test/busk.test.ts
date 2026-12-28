import { describe, expect, it } from 'vitest';
import type { Groove } from '@bb/audio';
import { buskAt, canPerform, cornerId, earn, isYours, onBeat, leanOf, paying, performSpot, PHRASE_BEATS, planBusk, pleased, refresh } from '../src/busk';
import type { PlacedEncounter } from '../src/play-world';
import { EMPTY, purseFrom, tipsOf } from '../src/purse';
import { crowdAt, FOLLOWERS, listenersAt, type Corner } from '../src/scene/corner';

const groove = (bpm: number, beats = 4, stepsPerBeat = 4): Groove => ({ bpm, steps: beats * stepsPerBeat, stepsPerBeat, hits: [] });
const STEP = 60 / 80 / 4;
/** Hits on every `every`th step of one phrase, `late` seconds late and `loose` seconds apart from even. */
const phrase = (every: number, late = 0, loose = 0) => Array.from({ length: Math.floor((PHRASE_BEATS * 4) / every) }, (_, i) => i * every * STEP + late + Math.sin(i * 12.9) * loose);

describe('a busk', () => {
  it('lasts about 30 seconds, in whole phrases, at every speed', () => {
    for (let bpm = 60; bpm <= 140; bpm += 4) {
      const p = planBusk(groove(bpm), 0);
      expect(Math.abs(p.phrases * p.phrase - 30)).toBeLessThanOrEqual(p.phrase / 2 + 1e-9);
    }
  });
  it('comes in at the top of a bar, after four beats and at most eight', () => {
    for (const beats of [2, 4, 8]) for (const now of [0, 1.234, 100.01]) {
      const { start, beat } = planBusk(groove(80, beats), now);
      const bar = Math.min(4, beats) * beat;
      expect(Math.abs(start / bar - Math.round(start / bar))).toBeLessThan(1e-6);
      expect(start - now).toBeGreaterThanOrEqual(4 * beat - 1e-6);
      expect(start - now).toBeLessThanOrEqual(8 * beat + 1e-6);
    }
  });
  it('counts you in, then goes phrase by phrase', () => {
    const p = planBusk(groove(80), 0);
    expect(buskAt(p, p.start - p.beat * 3.5)).toEqual({ part: 'count', left: 4 });
    expect(buskAt(p, p.start - 0.01)).toEqual({ part: 'count', left: 1 });
    expect(buskAt(p, p.start)).toEqual({ part: 'play', phrase: 0 });
    expect(buskAt(p, p.start + p.phrase * 1.5)).toEqual({ part: 'play', phrase: 1 });
    expect(buskAt(p, p.start + p.phrase * p.phrases)).toEqual({ part: 'over' });
  });
});

describe('who pays', () => {
  const share = (hits: number[]) => pleased(hits, hits, STEP);
  it('is everyone for any steady playing, however late the phone is', () => {
    for (const late of [0, 0.04, 0.09, 0.15]) for (const every of [1, 2, 4]) expect(share(phrase(every, late, 0.02))).toBe(1);
  });
  it('is nobody when you play nothing, and few when you hardly play', () => {
    expect(share([])).toBe(0);
    expect(share(phrase(4).slice(0, 2))).toBeCloseTo(0.25);
  });
  it('is fewer when you drift off the beat', () => {
    const off = phrase(2).map((t, i) => t + (i % 2 ? STEP / 2 : 0));
    expect(share(off)).toBeLessThan(0.7);
    expect(share(phrase(4, 0).map((t, i) => t * (1 + i * 0.013)))).toBeLessThan(1);
  });
  it('hears steady hits as on the beat, and one between two as not', () => {
    const hits = phrase(2, 0.05);
    const lean = leanOf(hits, STEP);
    expect(lean).toBeCloseTo(0.05);
    expect(onBeat(hits[3]!, STEP, lean)).toBe(true);
    expect(onBeat(hits[3]! + STEP / 2, STEP, lean)).toBe(false);
  });
  it('rounds to whole people', () => {
    expect(paying(7, 1)).toBe(7);
    expect(paying(7, 0.5)).toBe(4);
    expect(paying(7, 0)).toBe(0);
  });
});

describe('who listens', () => {
  const corner = (spots: number): Corner => ({ x: 0, z: 0, spots: Array.from({ length: spots }, (_, i) => [i, -3]), poles: [] });
  const stage = { x: 0, z: 0, yaw: 0 };
  it('is the corner and your followers, as far as there is room', () => {
    expect(listenersAt(corner(20), 0.2, 0, stage)).toBe(crowdAt(0.2));
    expect(listenersAt(corner(20), 1, FOLLOWERS, stage)).toBe(crowdAt(1) + FOLLOWERS);
    expect(listenersAt(corner(8), 1, FOLLOWERS, stage)).toBe(8);
    expect(listenersAt(corner(3), 1, 2, stage)).toBe(3);
  });
});

describe('tips from a corner', () => {
  it('add up, and the corner has paid until a battle is finished', () => {
    const once = earn(earn(EMPTY, 'a', 3), 'a', 4);
    expect(once).toMatchObject({ earned: 7, busked: ['a'] });
    expect(tipsOf({ won: [], best: {}, purse: once })).toBe(7);
    expect(refresh(once)).toMatchObject({ earned: 7, busked: [] });
    expect(refresh(EMPTY)).toBe(EMPTY);
  });
  it('nothing earned uses nothing up', () => expect(earn(EMPTY, 'a', 0)).toBe(EMPTY));
  it('are kept in the save, and a damaged list reads as empty', () => {
    const p = earn(EMPTY, 'enc.a', 5);
    expect(purseFrom(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(purseFrom({ busked: 'x' }).busked).toEqual([]);
    expect(purseFrom({ busked: [1, 'a', null] }).busked).toEqual(['a']);
  });
  it('are one corner at every tier, yours after any win there', () => {
    expect(cornerId('enc.a@5')).toBe(cornerId('enc.a'));
    const e = { songs: [{ id: 'enc.a' }, { id: 'enc.a@2' }] } as any;
    expect(isYours(e, new Set())).toBe(false);
    expect(isYours(e, new Set(['enc.a']))).toBe(true);
    expect(isYours(e, new Set(['enc.b']))).toBe(false);
  });
});

describe('street performing (ADR-0022)', () => {
  const at: [number, number] = [10, 20];
  const drummer = { id: 'enc.a@2', at, songs: [{ id: 'enc.a@1' }, { id: 'enc.a@2' }] } as unknown as PlacedEncounter;
  const boss = { id: 'enc.b@2', at, boss: { wins: 3 }, songs: [{ id: 'enc.b@1' }, { id: 'enc.b@2' }] } as unknown as PlacedEncounter;
  const all = [drummer, boss];
  it('is open on any block whose performer you have beaten, tipped or not', () => {
    expect(canPerform(all, drummer, new Set(['enc.a@2']))).toBe(true);
    expect(canPerform(all, drummer, new Set())).toBe(false);
  });
  it('waits while that block has a battle open for you, since walking up starts it', () => {
    expect(canPerform(all, drummer, new Set(['enc.a@1']))).toBe(false);
  });
  it('is open beside a boss you beat last season who is locked this season', () => {
    expect(canPerform(all, boss, new Set(['enc.b@1']))).toBe(true);
  });
  it('puts its spot on the pavement beside the musician, where a set walks you to', () => {
    const [x, z] = performSpot({ at, battleView: 0 });
    expect(Math.hypot(x - at[0], z - at[1])).toBeGreaterThan(1.8);
    expect(Math.hypot(x - at[0], z - at[1])).toBeLessThan(2.8);
  });
});
