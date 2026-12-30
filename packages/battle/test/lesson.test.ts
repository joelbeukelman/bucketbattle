import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { BackingDef, CurriculumDef, GrooveDef, lessonsOf, RudimentDef } from '@bb/schema';
import { cuesBetween, cycleHand, difficultyOf, FAR_AHEAD, FLAM, heldUp, lessonNotes, lessonTrack, loopTrack, playTrack, regrid, withBeats, type Drums, lessonProblems, lessonWindow, planLesson, roundOfHit, scoreRound, type Hit } from '../src';

const read = (f: string) => JSON.parse(readFileSync(`assets/data/rudiments/${f}.json`, 'utf8'));
const rudiments = RudimentDef.array().parse(read('pas-40'));
const grooves = GrooveDef.array().parse(read('grooves'));
const curriculum = CurriculumDef.parse(read('curriculum'));
const lessons = lessonsOf(curriculum, [...rudiments, ...grooves]);
const get = (id: string) => lessons.find((l) => l.id === id)!;
const tierOf = (id: string) => curriculum.tiers[get(id).tier]!;

describe('the curriculum', () => {
  it('teaches every groove, and every rudiment without rolls or drags, exactly once', () => {
    const parked = (r: RudimentDef) => (r.family === 'roll' && r.n > 3) || r.family === 'drag' || r.id === 'flam-drag';
    expect(lessons.map((l) => l.id).sort()).toEqual([...rudiments.filter((r) => !parked(r)), ...grooves].map((p) => p.id).sort());
  });
  it('gives the corner to Gallon; every season to all six, three songs each; and one boss of their own to each season (ADR-0020)', () => {
    const at = (tier: number) => lessons.filter((l) => l.tier === tier && !l.encore);
    expect([...new Set(at(0).map((l) => l.characterId))]).toEqual(['00-busker']);
    const six = ['01-rap', '02-metal', '03-country', '04-jazz', '05-marching', '06-kpop'];
    const bosses = ['23-rook', '24-cadence', '25-echo'];
    for (let t = 1; t < curriculum.tiers.length; t++) {
      for (const regular of six) expect(at(t).filter((l) => l.characterId === regular), `${regular} in season ${t}`).toHaveLength(3);
      expect([...new Set(at(t).map((l) => l.characterId))].filter((c) => bosses.includes(c))).toEqual([bosses[t - 1]]);
      expect(at(t).filter((l) => l.characterId === bosses[t - 1]), `boss of season ${t}`).toHaveLength(4);
    }
  });
  it('every song a lesson borrows exists, and each one is written for one of our patterns', () => {
    const songs = BackingDef.array().parse(read('backing'));
    for (const l of lessons) expect(songs.some((b) => b.id === l.song), l.id).toBe(true);
    for (const b of songs) expect([...rudiments, ...grooves].some((p) => p.id === b.id), b.id).toBe(true);
  });
  it.each(lessons.map((l) => [l.name, l] as const))('%s fits its turn, suits two thumbs, and is won by playing and not by mashing', (_, l) => {
    const tier = curriculum.tiers[l.tier]!;
    expect(lessonProblems(l, tier)).toEqual([]);
    const plan = planLesson(l, tier);
    const round = plan.rounds.at(-1)!;
    // The count-in, everyone's bars, and a bar of count-off in every round.
    expect(round.end).toBeCloseTo(((tier.bars + 1 + plan.rounds.length) * 240) / l.bpm);
    const perfect = round.notes.map((n): Hit => ({ pad: n.pad, time: round.reply + n.time }));
    expect(perfect.every((h) => roundOfHit(plan, h.time) === plan.rounds.length - 1)).toBe(true);
    expect(scoreRound(round, perfect)).toMatchObject({ score: 1, extra: 0 });
    const mash: Hit[] = [];
    for (let t = round.reply; t < round.end; t += 0.1) mash.push({ pad: 'low', time: t }, { pad: 'high', time: t });
    expect(scoreRound(round, mash).score).toBeLessThan(0.6);
  });
});

describe('lesson notes', () => {
  it('three over four really is three against four', () => {
    const l = get('three-over-four');
    const beats = (pad: string) => lessonNotes(l, 4).filter((n) => n.pad === pad).map((n) => n.step / 3);
    expect(beats('low')).toEqual([0, 1, 2, 3]);
    expect(beats('high')).toEqual([0, 4 / 3, 8 / 3]);
  });
  it('a flam is a quiet tap on the other drum, just ahead; both thumbs at once still counts', () => {
    const l = get('flam');
    const [grace, main] = lessonNotes(l, 4);
    expect([grace!.pad, main!.pad, main!.time - grace!.time]).toEqual(['low', 'high', FLAM]);
    const plan = planLesson(l, tierOf('flam'));
    const r = plan.rounds[0]!;
    const together = r.notes.map((n): Hit => ({ pad: n.pad, time: r.reply + n.time + (n.grace ? FLAM : 0) }));
    expect(scoreRound(r, together).marks).not.toContain('miss');
  });
  it('the window is the tier’s, less where notes are close, and sharper with every tier', () => {
    expect(lessonWindow({ ...get('gallop'), bpm: 60 }, { margin: 0.14, share: 0.45 })).toBe(0.14);
    expect(lessonWindow(get('flamacue'), { margin: 0.14, share: 0.45 })).toBeLessThan(0.1);
    for (const id of ['pulse', 'flamacue']) {
      const windows = curriculum.tiers.map((t) => lessonWindow(get(id), t));
      windows.slice(1).forEach((w, i) => expect(w).toBeLessThan(windows[i]!));
      // Two thumbs at once must still make a flam at the very end.
      expect(windows.at(-1)).toBeGreaterThan(FLAM * 1.5);
    }
  });
  it('says what is wrong in words', () => {
    const tier = { bars: 8, turn: 2 };
    expect(lessonProblems({ pattern: 'R R L L', stepsPerBeat: 4, bpm: 140 }, tier)[0]).toMatch(/One thumb/);
    expect(lessonProblems({ pattern: 'R - L - R -', stepsPerBeat: 2, bpm: 80 }, tier)[0]).toMatch(/3 beats/);
  });
});

describe('playing a lesson', () => {
  it('queues every sound once, however the time is sliced', () => {
    const track = loopTrack(get('flam'), 8, true);
    const whole = cuesBetween(track, -0.05, track.period! * 3);
    const sliced: unknown[] = [];
    let from = -0.05;
    while (from < track.period! * 3 - 1e-9) {
      const to = Math.min(from + 0.037, track.period! * 3);
      sliced.push(...cuesBetween(track, from, to));
      from = to;
    }
    const drums = (all: unknown[]) => all.filter((c) => 'pad' in (c as object)).length;
    expect(sliced.length).toBe(whole.length);
    // 4 flams a bar, 2 bars, 3 laps, and the grace note of the lap after.
    expect(drums(whole)).toBe(4 * 2 * 2 * 3 + 1);
  });
  it('the teacher only plays their own turns', () => {
    const plan = planLesson(get('gallop'), tierOf('gallop'));
    const drums = lessonTrack(plan, false).cues.filter((c) => 'pad' in c);
    expect(drums.length).toBe(plan.rounds.length * plan.rounds[0]!.notes.length);
    expect(drums.every((c) => plan.rounds.some((r) => c.at >= r.call - FLAM && c.at < r.ready - 1e-9))).toBe(true);
  });
  it('keeps the click on time however late the phone sounds', () => {
    vi.useFakeTimers();
    let clock = 10;
    const slack: number[] = [];
    const drums = { hit: () => {}, note: () => {}, click: (at: number) => void slack.push(at - clock), now: () => clock - 0.35, clock: () => clock } as unknown as Drums;
    const player = playTrack(drums, 'snare', loopTrack({ pattern: 'R - L -', stepsPerBeat: 2, bpm: 97 }, 8, true));
    // What you hear trails what is being played.
    expect(player.time()).toBeLessThan(-0.35);
    for (let i = 0; i < 200; i++) {
      clock += 0.04;
      vi.advanceTimersByTime(40);
    }
    player.stop();
    vi.useRealTimers();
    expect(slack.length).toBeGreaterThan(10);
    expect(Math.min(...slack)).toBeGreaterThan(0);
  });
  it('sits out a page that hangs for most of a second without a late sound', () => {
    vi.useFakeTimers();
    let clock = 10;
    const slack: number[] = [];
    const sound = (at: number) => void slack.push(at - clock);
    const drums = { hit: (_k: string, _p: string, at: number) => sound(at), note: () => {}, click: sound, now: () => clock, clock: () => clock } as unknown as Drums;
    const player = playTrack(drums, 'snare', lessonTrack(planLesson(get('single-paradiddle-diddle'), tierOf('single-paradiddle-diddle')), true), FAR_AHEAD);
    for (let i = 0; i < 40; i++) {
      // Every fifth time the page hangs.
      clock += i % 5 ? 0.04 : 0.9;
      vi.advanceTimersByTime(40);
    }
    player.stop();
    vi.useRealTimers();
    expect(slack.length).toBeGreaterThan(30);
    expect(Math.min(...slack)).toBeGreaterThan(0);
  });
  it('a tap counts from when the finger landed, however long the page took to hear of it', () => {
    expect(heldUp(1000, 1025)).toBeCloseTo(0.025);
    expect(heldUp(1000, 1250)).toBeCloseTo(0.25);
    // A clock that makes no sense changes little.
    expect(heldUp(2000, 1000)).toBe(0);
    expect(heldUp(0, 90000)).toBe(0.4);
  });
  it('changes tempo without losing its place, or playing anything twice', () => {
    vi.useFakeTimers();
    let now = 10;
    const hits: number[] = [];
    const drums: Drums = { tap: () => {}, hit: (_k, _p, at) => void hits.push(at!), click: () => {}, load: async () => {}, note: () => {}, loadBand: async () => {}, now: () => now, clock: () => now, setWireless: () => {}, setMuted: () => {}, pause: () => {}, resume: async () => {}, close: () => {} };
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 25; i++) {
        now += 0.04;
        vi.advanceTimersByTime(40);
      }
    };
    const pulse = { pattern: 'R - L -', stepsPerBeat: 2 as const };
    const player = playTrack(drums, 'snare', loopTrack({ ...pulse, bpm: 60 }, 8, false));
    run(3.3);
    player.set(loopTrack({ ...pulse, bpm: 120 }, 8, false));
    run(3);
    player.stop();
    vi.useRealTimers();
    const gaps = hits.slice(1).map((t, i) => t - hits[i]!);
    expect(gaps[0]).toBeCloseTo(1);
    expect(gaps.at(-1)).toBeCloseTo(0.5);
    expect(gaps.every((g) => g > 0.499 && g < 1.001)).toBe(true);
  });
});

describe('editing steps', () => {
  it('a click goes on, accent, flam, off; with both hands there is no flam', () => {
    const round = (from: string) => {
      const seen = [from];
      for (let i = 0; i < 4 && (i === 0 || seen.at(-1) !== from); i++) seen.push(cycleHand(seen.at(-1)!, 'R'));
      return seen;
    };
    expect(round('-')).toEqual(['-', 'R', '>R', 'fR', '-']);
    expect(round('L')).toEqual(['L', 'B', '>B', 'L']);
  });
  it('moves a rhythm to another grid and back', () => {
    expect(regrid({ pattern: 'R - L R', stepsPerBeat: 4 }, 8)).toBe('R - - - L - R -');
    expect(regrid({ pattern: 'R - - - L - R -', stepsPerBeat: 8 }, 4)).toBe('R - L R');
    expect(withBeats({ pattern: 'R L', stepsPerBeat: 2 }, 2)).toBe('R L R L');
    expect(withBeats({ pattern: 'R L R L', stepsPerBeat: 2 }, 1)).toBe('R L');
  });
});

describe('the seasons climb (ADR-0020)', () => {
  const mean = (ls: typeof lessons) => ls.reduce((n, l) => n + difficultyOf(l).score, 0) / ls.length;
  const played = lessons.filter((l) => !l.encore);
  const season = (t: number, who: string) => played.filter((l) => l.tier === t && l.characterId === who);
  const bosses = ['23-rook', '24-cadence', '25-echo'];
  const regulars = ['01-rap', '02-metal', '03-country', '04-jazz', '05-marching', '06-kpop'];
  it.each(regulars)('%s gets harder every season', (who) => {
    const means = [1, 2, 3].map((t) => mean(season(t, who)));
    expect(means, means.map((m) => m.toFixed(2)).join(' → ')).toEqual([...means].sort((a, b) => a - b));
  });
  it('every boss is harder than the season they close, and than the boss before', () => {
    const boss = bosses.map((b, i) => mean(season(i + 1, b)));
    for (let t = 1; t <= 3; t++) expect(boss[t - 1]!).toBeGreaterThan(mean(regulars.flatMap((r) => season(t, r))));
    expect(boss).toEqual([...boss].sort((a, b) => a - b));
  });
  it('the final boss is the hardest battle in the game', () => {
    const echo = mean(season(3, '25-echo'));
    for (const who of regulars) expect(mean(season(3, who)), who).toBeLessThan(echo);
  });
  it('the corner is easier than any season, and every battle climbs song by song, in small steps (user, 2026-12-28)', () => {
    const corner = mean(played.filter((l) => l.tier === 0));
    for (const t of [1, 2, 3]) expect(mean(regulars.flatMap((r) => season(t, r))), `season ${t}`).toBeGreaterThan(corner);
    for (const who of ['00-busker', ...regulars, ...bosses])
      for (const t of [0, 1, 2, 3]) {
        const scores = season(t, who).map((l) => difficultyOf(l).score);
        for (let i = 1; i < scores.length; i++) {
          expect(scores[i]!, `${who} season ${t}: ${scores.map((s) => s.toFixed(1)).join(' → ')}`).toBeGreaterThanOrEqual(scores[i - 1]!);
          expect(scores[i]! - scores[i - 1]!, `${who} season ${t}: ${scores.map((s) => s.toFixed(1)).join(' → ')}`).toBeLessThanOrEqual(2.5);
        }
      }
  });
  it('knows a cross-rhythm when it sees one', () => {
    expect(['three-over-two', 'three-over-four', 'waltz-over-four'].every((id) => difficultyOf(get(id)).cross)).toBe(true);
    expect(['gallop', 'swing', 'pulse', 'paradiddle-gallop'].some((id) => difficultyOf(get(id)).cross)).toBe(false);
  });
});
