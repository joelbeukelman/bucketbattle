/** Something to do at a moment, in steps: a film's sounds, or a cook's marks (ADR-0015). */
export interface Cue {
  at: number;
  /** Which thing it asks for. */
  who: number;
}
/** Each cue you have met, or missed, by its number. */
export type Met = Readonly<Record<number, boolean>>;

/** How far out a tap may be, in seconds. */
export const NEAR = 0.22;
/** Which cue thing `who`, played at `t` steps, was for: the nearest one still open, or null. */
export function cueAt(cues: readonly Cue[], met: Met, who: number, t: number, step: number): number | null {
  let best: number | null = null;
  cues.forEach((c, n) => {
    if (c.who !== who || n in met || Math.abs(c.at - t) * step > NEAR) return;
    if (best === null || Math.abs(c.at - t) < Math.abs(cues[best]!.at - t)) best = n;
  });
  return best;
}
/** Those that went by without you. The same one if there are none. */
export function gone(cues: readonly Cue[], met: Met, t: number, step: number): Met {
  const late = cues.flatMap((c, n) => (!(n in met) && (t - c.at) * step > NEAR ? [n] : []));
  return late.length ? { ...met, ...Object.fromEntries(late.map((n) => [n, false])) } : met;
}
export const hitsOf = (met: Met) => Object.values(met).filter(Boolean).length;
/** Good enough to go on: seven in ten. */
export const fine = (cues: readonly Cue[], met: Met) => hitsOf(met) >= Math.ceil(cues.length * 0.7);
export const allMet = (cues: readonly Cue[], met: Met) => Object.keys(met).length === cues.length;
