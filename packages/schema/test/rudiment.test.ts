import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RudimentDef, rudimentBeats, rudimentStrokes } from '../src';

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
