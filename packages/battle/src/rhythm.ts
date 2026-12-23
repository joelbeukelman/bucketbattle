/** The two drum sounds: `low` is the left pad, `high` the right. */
export type Pad = 'low' | 'high';

export interface Note {
  pad: Pad;
  /** Step on the pattern's own grid. */
  step: number;
  /** Seconds from the start of the pattern. */
  time: number;
}

/** One round, in seconds from the start of the battle: their turn, then yours. A bar of count-in comes first when the pattern or the tempo changes. */
export interface Round {
  start: number;
  call: number;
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

export type Part = 'count' | 'call' | 'reply' | 'over';

export function partAt(plan: BattlePlan, t: number): { round: number; part: Part } {
  const round = plan.rounds.findIndex((r) => t < r.end);
  if (round < 0) return { round: plan.rounds.length - 1, part: 'over' };
  const r = plan.rounds[round]!;
  return { round, part: t < r.call ? 'count' : t < r.reply ? 'call' : 'reply' };
}

export interface Hit {
  pad: Pad;
  /** Seconds from the start of the battle. */
  time: number;
}

/** The round a tap belongs to, or -1. Taps outside your turn are free: play along as much as you like. */
export const roundOfHit = (plan: BattlePlan, time: number) => plan.rounds.findIndex((r) => time >= r.reply - r.window && time <= r.end + r.window);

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
