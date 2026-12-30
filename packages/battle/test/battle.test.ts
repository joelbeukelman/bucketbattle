import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BACKING_BEATS, BackingDef, backingNotes, CurriculumDef, GrooveDef, lessonsOf, RudimentDef, WorldDef } from '@bb/schema';
import { battleResult, battleTrack, hitsOf, lagOf, partAt, planBattle, roundOfHit, scoreRound, SLOW, winsNeeded, type Hit } from '../src';

const read = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
const curriculum = CurriculumDef.parse(read('curriculum'));
const lessons = lessonsOf(curriculum, [...RudimentDef.array().parse(read('pas-40')), ...GrooveDef.array().parse(read('grooves'))]);
const backings = BackingDef.array().parse(read('backing'));

// Slowly at 90 bpm, then two rounds at 120: a bar lasts 2 seconds.
const tier = { bars: 4, turn: 1, margin: 0.14, share: 0.45 };
const quarters = { pattern: 'L R', stepsPerBeat: 2 as const, bpm: 120 };
const plan = planBattle([{ ...quarters, pattern: 'L - R -' }], tier);
const track = plan.rounds[1]!;
const play = (shift = 0): Hit[] => track.notes.map((n) => ({ pad: n.pad, time: track.reply + n.time + shift }));

describe('planBattle', () => {
  it('starts slowly, counts in again when the speed changes, counts you off before every reply, and always has an odd number of rounds', () => {
    const slow = 8 / 3;
    const at = 4 * slow;
    const want = [[0, slow, 2 * slow, 3 * slow, 4 * slow], [at, at + 2, at + 4, at + 6, at + 8], [at + 8, at + 8, at + 10, at + 12, at + 14]];
    plan.rounds.forEach((r, i) => [r.start, r.call, r.ready, r.reply, r.end].forEach((t, k) => expect(t).toBeCloseTo(want[i]![k]!)));
    expect([1, 3, 6, 9, at + 1, at + 9, at + 11, at + 15].map((t) => partAt(plan, t).part)).toEqual(['count', 'call', 'ready', 'reply', 'count', 'call', 'ready', 'over']);
    for (const n of [1, 2, 3]) expect(planBattle(Array(n).fill(quarters), tier).rounds.length % 2).toBe(1);
  });
});

describe('scoreRound', () => {
  const score = (hits: Hit[]) => scoreRound(track, hits);
  it('rewards timing', () => {
    expect(score(play()).score).toBe(1);
    expect(score(play(0.1)).marks).toEqual(['good', 'good', 'good', 'good']);
    expect(score(play(0.2)).score).toBe(0);
    expect(score([]).score).toBe(0);
  });
  it('needs the right drum', () => expect(score(play().map((h) => ({ ...h, pad: 'low' }))).marks).toEqual(['perfect', 'miss', 'perfect', 'miss']));
  it('taps before your turn belong to no round, but an eager first note does', () => {
    expect(roundOfHit(plan, track.reply - 1)).toBe(-1);
    expect(roundOfHit(plan, track.reply - 0.1)).toBe(1);
  });
});

describe('a phone that sounds late', () => {
  /** A whole battle, every tap `lag` seconds off and a little uneven. */
  const played = (p: ReturnType<typeof planBattle>, lag: number): Hit[] => p.rounds.flatMap((r) => r.notes.map((n, i) => ({ pad: n.pad, time: r.reply + n.time + lag + ((i % 3) - 1) * 0.008 }))).sort((a, b) => a.time - b.time);
  it.each([-0.18, -0.1, 0, 0.1, 0.18])('playing %d s off, but in time, wins every round of every lesson', (lag) => {
    for (const l of lessons) {
      const p = planBattle([l], curriculum.tiers[l.tier]!);
      const hits = played(p, lag);
      p.rounds.forEach((r, i) => {
        const soFar = hits.filter((h) => h.time < r.end + 0.2);
        expect(scoreRound(r, hitsOf(p, soFar, i, lagOf(p, soFar))).score, `${l.id}, round ${i}`).toBeGreaterThan(0.9);
      });
    }
  });
  it('keeps what it knew until there is enough to go on, and never forgives uneven playing', () => {
    expect(lagOf(plan, played(plan, 0.1).slice(0, 3), 0.05)).toBe(0.05);
    const uneven = track.notes.map((n, i): Hit => ({ pad: n.pad, time: track.reply + n.time + (i % 2 ? 0.17 : -0.17) }));
    expect(scoreRound(track, hitsOf(plan, uneven, 1, lagOf(plan, uneven))).score).toBeLessThan(0.6);
  });
});

it('most rounds wins', () => {
  expect(battleResult([1, 0.6, 0], 0.6)).toMatchObject({ won: true, rounds: 2 });
  expect(battleResult([1, 0.59, 0], 0.6).won).toBe(false);
});

describe('shipped battles', () => {
  const setlists = curriculum.courses.flatMap((c) => curriculum.tiers.map((t, i) => [`${c.characterId}, tier ${i}`, t, lessons.filter((l) => l.characterId === c.characterId && l.tier === i)] as const)).filter(([, , mine]) => mine.length);
  it.each(setlists)('%s: every round can be won by playing it right and not by mashing', (_, t, mine) => {
    const p = planBattle(mine, t);
    p.rounds.forEach((r, i) => {
      const perfect = r.notes.map((n): Hit => ({ pad: n.pad, time: r.reply + n.time }));
      expect(perfect.every((h) => roundOfHit(p, h.time) === i)).toBe(true);
      expect(scoreRound(r, perfect).score).toBe(1);
      const mash: Hit[] = [];
      for (let at = r.reply; at < r.end; at += 0.1) mash.push({ pad: 'low', time: at }, { pad: 'high', time: at });
      expect(scoreRound(r, mash).score).toBeLessThan(0.6);
      expect(scoreRound(r, hitsOf(p, mash, i, lagOf(p, mash))).score).toBeLessThan(0.6);
    });
  });
  it('the band plays on through the slow round, every count-in and every count-off, and every turn starts on its downbeat (user, 2026-12-28)', () => {
    const mine = lessons.filter((l) => l.characterId === '00-busker');
    const p = planBattle(mine, curriculum.tiers[0]!);
    expect(p.parts.map((x) => [x.lesson, x.slow])).toEqual([[0, true], [0, false], [1, false], [2, false]]);
    expect(p.rounds[0]!.beat * SLOW).toBeCloseTo(p.rounds[1]!.beat);
    // Every battle in the game, every seed: the band's loop starts over on every turn, theirs and yours.
    const battles = new Map<string, typeof lessons>();
    for (const l of lessons.filter((x) => !x.encore)) battles.set(`${l.characterId}@${l.tier}`, [...(battles.get(`${l.characterId}@${l.tier}`) ?? []), l]);
    const key = (c: { voice: string; midi: number; at: number }) => `${c.voice}${c.midi}@${c.at.toFixed(4)}`;
    for (const [id, ls] of battles) {
      const battle = planBattle(ls, curriculum.tiers[ls[0]!.tier]!, 3);
      const cues = battleTrack(battle, ls.map((l) => backings.find((b) => b.id === l.song))).cues;
      const notes = cues.filter((c): c is Extract<typeof c, { voice: string }> => 'voice' in c);
      for (const { lesson, rounds } of battle.parts) {
        const loop = backingNotes(backings.find((b) => b.id === ls[lesson]!.song)!);
        const { beat } = rounds[0]!;
        /** What the band plays from `top`, the loop's top, between `from` and `to`. */
        const want = (top: number, from: number, to: number) =>
          new Set(
            [-1, 0, 1].flatMap((lap) =>
              loop.map((n) => ({ ...n, at: top + (lap * BACKING_BEATS + n.beat) * beat })).filter((n) => n.at >= from - 1e-6 && n.at < to - 1e-6).map(key),
            ),
          );
        const heard = (from: number, to: number) => new Set(notes.filter((n) => n.at >= from - 1e-6 && n.at < to - 1e-6).map(key));
        for (const r of rounds) {
          expect(heard(r.call, r.ready), `${id} their turn`).toEqual(want(r.call, r.call, r.ready));
          expect(heard(r.reply, r.end), `${id} your turn`).toEqual(want(r.reply, r.reply, r.end));
          // The count-off plays the loop's last bar, into the top; the four count clicks still come over it.
          expect(heard(r.ready, r.reply), `${id} count-off`).toEqual(want(r.reply, r.ready, r.reply));
          expect(heard(r.ready, r.reply).size, `${id} count-off`).toBeGreaterThan(0);
          expect(cues.filter((c) => 'click' in c && c.at > r.ready - 1e-6 && c.at < r.reply - 0.1).map((c) => 'click' in c && c.click)).toEqual(['count', 'count', 'count', 'count']);
        }
        expect(heard(rounds[0]!.start, rounds[0]!.call).size, `${id} count-in`).toBeGreaterThan(0);
        // Nothing rings on into the next piece.
        for (const r of rounds) for (const [from, to] of [[r.call, r.ready], [r.ready, r.reply], [r.reply, r.end]] as const)
          for (const n of notes) if (n.at >= from - 1e-6 && n.at < to - 1e-6) expect(n.at + n.length, id).toBeLessThanOrEqual(to + 1e-6);
      }
    }
  });

  it('level 2: all six every season, in any order, then that season’s boss after all six (ADR-0020)', () => {
    const { encounters, tiers } = WorldDef.parse(JSON.parse(readFileSync('assets/data/worlds/level-02.json', 'utf8')));
    const inSeason = (t: number) => encounters.filter((e) => !e.tiers || e.tiers.includes(t));
    const six = ['Bap', 'Casey', 'Click', 'Deuce', 'Dot', 'Rudy'];
    expect(tiers.map((t) => inSeason(t).map((e) => e.label).sort())).toEqual([
      [...six, 'Rook'].sort(),
      [...six, 'Cadence'].sort(),
      [...six, 'Echo'].sort(),
    ]);
    const here = inSeason(1);
    const need = (won: string[]) => Object.fromEntries(here.map((e) => [e.label, winsNeeded(here, e, new Set(won.map((n) => here.find((x) => x.label === n)!.id)))]));
    expect(need([])).toEqual({ Bap: 0, Casey: 0, Click: 0, Deuce: 0, Dot: 0, Rudy: 0, Rook: 6 });
    expect(need(['Bap', 'Casey', 'Click', 'Deuce', 'Dot']).Rook).toBe(1);
    expect(need(six).Rook).toBe(0);
    // A boss from an earlier season doesn't count toward this one's.
    const cadence = encounters.find((e) => e.label === 'Cadence')!;
    const rook = { ...encounters.find((e) => e.label === 'Rook')!, retired: true };
    expect(winsNeeded([rook, cadence], cadence, new Set([rook.id]))).toBe(6);
    expect(winsNeeded([rook], rook, new Set([rook.id]))).toBe(0);
  });
});
