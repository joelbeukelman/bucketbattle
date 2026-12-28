import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { songGroove, SONG_STEPS } from '@bb/audio';
import { BackingDef, CurriculumDef, SetDef } from '@bb/schema';
import { planBusk, SONG_PHRASE_BEATS } from '../src/busk';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../assets/data/rudiments/${f}`, import.meta.url), 'utf8'));
const sets = SetDef.array().parse(read('sets.json'));
const bands = BackingDef.array().parse(read('backing.json'));
const curriculum = CurriculumDef.parse(read('curriculum.json'));
const bars = (s: SetDef) => s.sections.reduce((n, x) => n + x.bars, 0);

describe('street performers’ songs (ADR-0023)', () => {
  it('every musician who battles has one, and only one', () => {
    for (const { characterId } of curriculum.courses) expect(sets.filter((s) => s.characterId === characterId), characterId).toHaveLength(1);
  });
  it('plays over bands that exist, each in the feel of the drums over it', () => {
    for (const s of sets)
      for (const x of s.sections) {
        if (!x.band) continue;
        const band = bands.find((b) => b.id === x.band);
        expect(band, `${s.characterId}: ${x.band}`).toBeDefined();
        for (const id of [x.drums, x.fill]) if (id) expect(s.grooves[id]!.stepsPerBeat % 3 === 0, `${s.characterId}: ${id} over ${x.band}`).toBe(band!.stepsPerBeat === 3);
      }
  });
  it('goes somewhere: at least three grooves, two bands, a fill and an ending', () => {
    for (const s of sets) {
      expect(new Set(s.sections.map((x) => x.drums).filter(Boolean)).size, s.characterId).toBeGreaterThanOrEqual(3);
      expect(new Set(s.sections.map((x) => x.band).filter(Boolean)).size, s.characterId).toBeGreaterThanOrEqual(2);
      expect(s.sections.some((x) => x.fill), s.characterId).toBe(true);
      expect(s.sections.at(-1)!.fill, s.characterId).toBeDefined();
      // The same groove over the same band twice running is one long section that repeats.
      s.sections.slice(1).forEach((x, i) => expect([x.drums, x.band], s.characterId).not.toEqual([s.sections[i]!.drums, s.sections[i]!.band]));
    }
  });
  it('builds into one long groove with the band under it, bar for bar', () => {
    for (const s of sets) {
      const g = songGroove(s, bands);
      expect(g.steps, s.characterId).toBe(bars(s) * 4 * SONG_STEPS);
      expect(g.hits.length, s.characterId).toBeGreaterThan(bars(s) * 2);
      expect(g.notes!.length, s.characterId).toBeGreaterThan(0);
      expect(Math.max(...g.hits.map((h) => h.step)), s.characterId).toBeLessThan(g.steps);
      expect(Math.max(...g.notes!.map((n) => n.step + n.length)), s.characterId).toBeLessThanOrEqual(g.steps + 1e-9);
      // A section with no band is silent underneath.
      let at = 0;
      for (const x of s.sections) {
        const end = at + x.bars * 4 * SONG_STEPS;
        if (!x.band) expect(g.notes!.some((n) => n.step >= at && n.step < end), `${s.characterId} break`).toBe(false);
        at = end;
      }
    }
  });
  it('lasts the whole song, paid four bars at a time, and lasts between about a minute and a minute and a half', () => {
    for (const s of sets) {
      const g = songGroove(s, bands);
      const plan = planBusk(g, 3.21, bars(s) * 4);
      expect(plan.phrases * plan.beats, s.characterId).toBe(bars(s) * 4);
      expect(plan.beats).toBe(SONG_PHRASE_BEATS);
      const seconds = (bars(s) * 4 * 60) / s.bpm;
      expect(seconds, s.characterId).toBeGreaterThan(60);
      expect(seconds, s.characterId).toBeLessThan(95);
    }
  });
});

describe('a song on the street clock', () => {
  const g = { bpm: 60, steps: 8, stepsPerBeat: 2, hits: [{ step: 0, hand: 'L' as const, pad: 'low' as const, loudness: 1 }], notes: [{ step: 4, voice: 'bass' as const, midi: 40, length: 2 }] };
  it('starts at its origin, and once is once', async () => {
    const { hitsBetween, notesBetween } = await import('@bb/audio');
    const once = { ...g, origin: 10, once: true };
    expect(hitsBetween(once, 0, 30).map((h) => h.time)).toEqual([10]);
    expect(notesBetween(once, 0, 30).map((n) => [n.time, n.length])).toEqual([[12, 1]]);
    expect(hitsBetween({ ...g, origin: 10 }, 0, 20).map((h) => h.time)).toEqual([2, 6, 10, 14, 18]);
  });
});
