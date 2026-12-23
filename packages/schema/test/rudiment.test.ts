import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CurriculumDef, GrooveDef, RudimentDef, rudimentBeats, rudimentStrokes } from '../src';

const all = RudimentDef.array().parse(JSON.parse(readFileSync('assets/data/rudiments/pas-40.json', 'utf8')));
const get = (id: string) => all.find((r) => r.id === id)!;
const hands = (id: string) => rudimentStrokes(get(id)).map((s) => s.hand).join('');

describe('the 40 rudiments', () => {
  it('are all there, in order, in the four families', () => {
    expect(all.map((r) => r.n)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(new Set(all.map((r) => r.id)).size).toBe(40);
    const count = (f: string) => all.filter((r) => r.family === f).length;
    expect(['roll', 'diddle', 'flam', 'drag'].map(count)).toEqual([15, 4, 11, 10]);
  });
  it.each(all.map((r) => [r.name, r] as const))('%s loops evenly inside an 8 bar lesson', (_, r) => expect(32 % rudimentBeats(r)).toBe(0));
  it('numbered rolls have as many strokes as their name says, and swap hands cleanly', () => {
    const rolls = { five: 5, six: 6, seven: 7, nine: 9, ten: 10, eleven: 11, thirteen: 13, fifteen: 15, seventeen: 17 };
    const swap = (s: string) => [...s].map((c) => (c === 'R' ? 'L' : 'R')).join('');
    for (const [word, strokes] of Object.entries(rolls)) {
      const h = hands(`${word}-stroke-roll`);
      expect([strokes, strokes * 2], word).toContain(h.length);
      if (h.length > strokes) expect(h.slice(strokes)).toBe(swap(h.slice(0, strokes)));
    }
  });
  it('never asks one hand for more than three back to back, counting the loop', () => {
    // A rest between strokes gives the hand time, so rests stay in.
    for (const r of all) expect(r.pattern.replace(/[^RL-]/g, '').repeat(2), r.name).not.toMatch(/RRRR|LLLL/);
  });
});

describe('rudimentStrokes', () => {
  it('reads hands, accents, ornaments and time', () => {
    expect(hands('single-paradiddle')).toBe('RLRRLRLL');
    expect(rudimentStrokes(get('flam-drag')).slice(0, 4)).toEqual([
      { hand: 'R', beat: 0, accent: true, ornament: 'flam' },
      { hand: 'L', beat: 2 / 6, accent: false },
      { hand: 'L', beat: 3 / 6, accent: false },
      { hand: 'R', beat: 4 / 6, accent: false },
    ]);
  });
  it('refuses a typo and a pattern that stops mid-beat', () => {
    expect(RudimentDef.safeParse({ ...all[0], pattern: 'R L R Q' }).success).toBe(false);
    expect(RudimentDef.safeParse({ ...all[0], pattern: 'R L R' }).success).toBe(false);
  });
});

describe('the finger-friendly curriculum', () => {
  const read = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
  const grooves = GrooveDef.array().parse(read('grooves'));
  const { tiers, lessons } = CurriculumDef.parse(read('curriculum'));
  const patterns = new Map([...all, ...grooves].map((p) => [p.id, p]));
  const taught = lessons.flatMap((l) => l.teaches);

  it('teaches every groove, and every rudiment without rolls or drags, exactly once', () => {
    const parked = (r: RudimentDef) => (r.family === 'roll' && r.n > 3) || r.family === 'drag' || r.id === 'flam-drag';
    expect([...taught].sort()).toEqual([...all.filter((r) => !parked(r)), ...grooves].map((p) => p.id).sort());
  });
  it('gives the corner to Gallon, then one lesson per tier to each of the six', () => {
    const at = (tier: number) => lessons.filter((l) => l.tier === tier).map((l) => l.characterId).sort();
    expect(new Set(at(0))).toEqual(new Set(['00-busker']));
    for (let t = 1; t < tiers.length; t++) expect(at(t)).toEqual(['01-rap', '02-metal', '03-country', '04-jazz', '05-marching', '06-kpop']);
  });
  it.each(lessons.flatMap((l) => l.teaches.map((id) => [id, l] as const)))('%s can be played with two thumbs', (id, { bpm, tier }) => {
    const p = patterns.get(id)!;
    const beats = rudimentBeats(p);
    expect((tiers[tier]!.turn * 4) % beats).toBe(0);
    const ms = 60000 / bpm;
    const taps = [0, 1].flatMap((loop) =>
      rudimentStrokes(p).flatMap((s) => {
        expect([undefined, 'flam']).toContain(s.ornament);
        const time = (s.beat + loop * beats) * ms;
        // A flam's quiet tap comes from the other hand, about 30 ms early.
        return s.ornament ? [{ hand: s.hand === 'R' ? 'L' : 'R', time: time - 30 }, { hand: s.hand, time }] : [{ hand: s.hand, time }];
      }),
    );
    for (const hand of ['L', 'R']) {
      const times = taps.filter((t) => t.hand === hand).map((t) => t.time).sort((a, b) => a - b);
      // One thumb repeating faster than about 6 or 7 times a second falls apart.
      for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(150);
    }
  });
  it('three over four really is three against four', () => {
    const s = rudimentStrokes(patterns.get('three-over-four')!);
    const beats = (hand: string) => s.filter((x) => x.hand === hand).map((x) => x.beat);
    expect(beats('L')).toEqual([0, 1, 2, 3]);
    expect(beats('R')).toEqual([0, 4 / 3, 8 / 3]);
  });
});
