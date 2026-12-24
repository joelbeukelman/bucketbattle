/** The two drum sounds: `low` is the left pad, `high` the right. */
export type Pad = 'low' | 'high';

export interface Note {
  pad: Pad;
  /** Step on the pattern's own grid. */
  step: number;
  /** Seconds from the start of the pattern. */
  time: number;
}

/** One round, in seconds from the start of the battle: their turn, a bar that counts you off, then yours. A bar of count-in comes first when the pattern or the tempo changes. */
export interface Round {
  start: number;
  call: number;
  /** Their turn is over and the count-off starts. */
  ready: number;
  reply: number;
  end: number;
  bars: number;
  /** Seconds. */
  beat: number;
  /** Seconds either side of a note that still count. */
  window: number;
  notes: Note[];
}

export interface BattlePlan {
  rounds: Round[];
  /** When the last tap can no longer count. */
  end: number;
}

export type Part = 'count' | 'call' | 'ready' | 'reply' | 'over';

export function partAt(plan: BattlePlan, t: number): { round: number; part: Part } {
  const round = plan.rounds.findIndex((r) => t < r.end);
  if (round < 0) return { round: plan.rounds.length - 1, part: 'over' };
  const r = plan.rounds[round]!;
  return { round, part: t < r.call ? 'count' : t < r.ready ? 'call' : t < r.reply ? 'ready' : 'reply' };
}

export interface Hit {
  pad: Pad;
  /** Seconds from the start of the battle. */
  time: number;
}

/** The round a tap belongs to, or -1. Taps outside your turn are free: play along as much as you like. */
export const roundOfHit = (plan: BattlePlan, time: number) => plan.rounds.findIndex((r) => time >= r.reply - r.window && time <= r.end + r.window);

/** As far as taps may sit from the beat, all by the same amount, and still be in time. */
export const LAG_MAX = 0.2;
/** Fewer taps than this near a note say nothing about the lag yet. */
const LAG_TAPS = 4;
const LAG_MEMORY = 24;

/**
 * How late (or below zero, early) this player's taps land as a whole, in seconds. A phone sounds your drum a moment after your finger
 * lands, so whoever lines the drum they hear up with the click taps early by that much. It is the phone's doing, not the player's, and
 * no browser reports it all. So we look for the shift that makes the latest taps fit the notes best. `known` stands until there is enough to go on.
 */
export function lagOf(plan: BattlePlan, hits: Hit[], known = 0): number {
  const near = hits.slice(-LAG_MEMORY).flatMap((h) => {
    const off = plan.rounds.flatMap((r) =>
      h.time < r.ready || h.time > r.end + r.window + LAG_MAX
        ? []
        : r.notes.filter((n) => n.pad === h.pad && !(n as { grace?: boolean }).grace).map((n) => ({ by: h.time - r.reply - n.time, window: r.window })).filter((o) => Math.abs(o.by) <= LAG_MAX + o.window),
    );
    return off.length ? [off] : [];
  });
  if (near.length < LAG_TAPS) return known;
  let best = known;
  let most = 0;
  for (let ms = -LAG_MAX * 1000; ms <= LAG_MAX * 1000; ms += 5) {
    const lag = ms / 1000;
    const fit = near.reduce((sum, off) => sum + Math.max(...off.map((o) => 1 - ((o.by - lag) / o.window) ** 2), 0), 0) - Math.abs(lag - known) * 0.5;
    if (fit > most) [best, most] = [lag, fit];
  }
  return best;
}

/** The taps of one round, with the player's lag taken out. */
export const hitsOf = (plan: BattlePlan, hits: Hit[], round: number, lag: number): Hit[] => hits.map((h) => ({ ...h, time: h.time - lag })).filter((h) => roundOfHit(plan, h.time) === round);

/** A round is settled once its last note can no longer be hit, however late the phone. */
export const settled = (r: Round, t: number) => t > r.end + r.window + LAG_MAX;

export type Mark = 'perfect' | 'good' | 'miss';
const WORTH: Record<Mark, number> = { perfect: 1, good: 0.75, miss: 0 };

export interface RoundScore {
  /** One per note, in order. */
  marks: Mark[];
  /** Taps that matched nothing. Each costs a quarter of a note, so mashing never wins. */
  extra: number;
  /** 0 to 1. */
  score: number;
}

/** Match each tap to the closest unplayed note on the same pad. */
export function scoreRound(round: Round, hits: Hit[]): RoundScore {
  const marks: Mark[] = round.notes.map(() => 'miss');
  let extra = 0;
  for (const hit of hits) {
    let best = -1;
    let off = round.window;
    round.notes.forEach((n, i) => {
      const d = Math.abs(round.reply + n.time - hit.time);
      if (n.pad === hit.pad && marks[i] === 'miss' && d <= off) [best, off] = [i, d];
    });
    if (best < 0) extra++;
    else marks[best] = off <= round.window * 0.45 ? 'perfect' : 'good';
  }
  const got = marks.reduce((sum, m) => sum + WORTH[m], 0);
  return { marks, extra, score: Math.max(0, (got - extra * 0.25) / round.notes.length) };
}

export interface BattleResult {
  won: boolean;
  /** Average over the rounds, 0 to 1. */
  score: number;
  /** Rounds taken by the player. */
  rounds: number;
}

/** Take most of the rounds to win. */
export function battleResult(scores: number[], pass: number): BattleResult {
  const rounds = scores.filter((s) => s >= pass).length;
  return { won: rounds * 2 > scores.length, score: scores.reduce((a, b) => a + b, 0) / scores.length, rounds };
}
