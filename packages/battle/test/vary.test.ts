import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CurriculumDef, GrooveDef, lessonsOf, RudimentDef, rudimentBeats } from '@bb/schema';
import { closestTaps, lessonNotes, planBattle, withBeats } from '../src';
import { vary } from '../src/vary';

const read = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
const curriculum = CurriculumDef.parse(read('curriculum'));
const lessons = lessonsOf(curriculum, [...RudimentDef.array().parse(read('pas-40')), ...GrooveDef.array().parse(read('grooves'))]);
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7 + 3);
const turnOf = (tier: number) => curriculum.tiers[tier]!.turn * 4;

/** The tightest gap one thumb gets in a turn played once, not looped. */
const tightest = (pattern: string, l: (typeof lessons)[number], beats: number) => {
  const notes = lessonNotes({ ...l, pattern }, beats);
  let closest = Infinity;
  for (const pad of ['low', 'high'] as const) {
    const t = notes.filter((n) => n.pad === pad).map((n) => n.time).sort((a, b) => a - b);
    for (let i = 1; i < t.length; i++) closest = Math.min(closest, t[i]! - t[i - 1]!);
  }
  return closest;
};

describe('vary (ADR-0016)', () => {
  it.each(lessons.map((l) => [l.id, l] as const))('%s: never asks more of a thumb than the lesson does, and keeps its length', (_, l) => {
    const beats = turnOf(l.tier);
    const others = lessons.filter((o) => o.characterId === l.characterId && o.tier === l.tier && o.id !== l.id);
    for (const seed of SEEDS)
      for (const round of [0, 1]) {
        const v = vary(l, beats, round, seed, others);
        expect(v.pattern.split(' ').length).toBe(beats * l.stepsPerBeat);
        expect(tightest(v.pattern, l, beats)).toBeGreaterThanOrEqual(closestTaps(l) - 1e-9);
      }
  });

  it.each(lessons.filter((l) => turnOf(l.tier) > rudimentBeats(l)).map((l) => [l.id, l] as const))('%s: starts as written, and the rounds differ from the plain loop', (_, l) => {
    const beats = turnOf(l.tier);
    const plain = withBeats(l, beats).split(' ');
    const bar = Math.round(rudimentBeats(l) * l.stepsPerBeat);
    let changed = 0;
    for (const seed of SEEDS) {
      const v = vary(l, beats, 1, seed);
      expect(v.pattern.split(' ').slice(0, bar)).toEqual(plain.slice(0, bar));
      if (v.pattern !== plain.join(' ')) changed++;
    }
    expect(changed).toBe(SEEDS.length);
  });

  it('the second round of a lesson changes more than the first', () => {
    let [first, second] = [0, 0];
    for (const l of lessons)
      for (const seed of SEEDS) {
        first += vary(l, turnOf(l.tier), 0, seed).moves.filter(Boolean).length;
        second += vary(l, turnOf(l.tier), 1, seed).moves.filter(Boolean).length;
      }
    expect(second).toBeGreaterThan(first);
  });

  it('keeps the corner gentle: no turn there starts from its middle (user, 2026-12-28)', () => {
    const mine = lessons.filter((l) => l.characterId === '00-busker' && l.tier === 0);
    const tier = curriculum.tiers[0]!;
    expect(tier.gentle).toBe(true);
    const moves = SEEDS.flatMap((seed) => planBattle(mine, tier, seed).rounds.flatMap((r) => r.moves ?? []));
    expect(moves).not.toContain('rotate');
    expect(moves.filter(Boolean).length).toBeGreaterThan(0);
  });

  it('one seed is one battle; another seed is another', () => {
    const mine = lessons.filter((l) => l.characterId === '00-busker' && l.tier === 0);
    const tier = curriculum.tiers[0]!;
    const notes = (seed: number) => planBattle(mine, tier, seed).rounds.map((r) => r.notes.map((n) => `${n.pad}${n.time.toFixed(3)}`).join());
    expect(notes(5)).toEqual(notes(5));
    expect(notes(5)).not.toEqual(notes(6));
    // The slow round is the lesson as written, whatever the seed.
    expect(planBattle(mine, tier, 5).rounds[0]!.notes).toEqual(planBattle(mine, tier).rounds[0]!.notes);
    // Without a seed, every round is the plain loop, as before.
    expect(new Set(planBattle(mine, tier).parts.filter((p) => !p.slow && p.lesson === 0).flatMap((p) => p.rounds.map((r) => JSON.stringify(r.notes)))).size).toBe(1);
  });

  it('can borrow a bar from an easier lesson earlier in the battle', () => {
    const [pulse, roll] = ['pulse', 'single-stroke-roll'].map((id) => lessons.find((l) => l.id === id)!);
    const borrowed = SEEDS.some((seed) => vary(roll!, 8, 1, seed, [pulse!]).moves.includes('borrow'));
    expect(borrowed).toBe(true);
  });
});
