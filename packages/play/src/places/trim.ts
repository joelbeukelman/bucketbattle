/** Marlow's (ADR-0015): six strips of hair, combed down, cut up, then a bit of water. Any speed will do, as long as it is even. */
export const BANDS = 6;
export interface Trim {
  /** 0 combing, 1 cutting, 2 the bottle, 3 done. */
  tool: number;
  comb: readonly boolean[];
  cut: readonly boolean[];
  puffs: number;
  last: number;
  pace: number;
  /** The last stroke lurched, so it did not take. */
  slip: boolean;
}
const none = Array.from({ length: BANDS }, () => false);
const all = none.map(() => true);
export const SHAGGY: Trim = { tool: 0, comb: none, cut: none, puffs: 0, last: -9, pace: 0, slip: false };
export const NEAT: Trim = { ...SHAGGY, tool: 3, comb: all, cut: all, puffs: 9 };
/** The nearest strip not done yet. */
const free = (strips: readonly boolean[], band: number) => strips.flatMap((done, i) => (done ? [] : [i])).sort((a, b) => Math.abs(a - band) - Math.abs(b - band))[0]!;

/** One stroke of the tool in your hand, on or near strip `band`, at `time` in seconds. */
export function stroke(t: Trim, band: number, time: number, puffs: number): Trim {
  if (t.tool > 2) return t;
  const gap = time - t.last;
  // You stopped to look, or this is the first one.
  const fresh = gap > 2.2;
  if (!fresh && (gap < 0.13 || (t.pace && Math.max(gap / t.pace, t.pace / gap) > 1.55))) return { ...t, last: time, pace: 0, slip: true };
  const next: Trim = { ...t, last: time, pace: fresh ? 0 : t.pace ? t.pace + (gap - t.pace) * 0.4 : gap, slip: false };
  const over = (n: Trim, done: boolean): Trim => (done ? { ...n, tool: t.tool + 1, last: -9, pace: 0 } : n);
  if (t.tool === 2) return over({ ...next, puffs: t.puffs + 1 }, t.puffs + 1 === puffs);
  const key = t.tool ? 'cut' : 'comb';
  const at = free(t[key], band);
  const strips = t[key].map((done, i) => done || i === at);
  return over({ ...next, [key]: strips }, strips.every(Boolean));
}
