/** Spin Cycle (ADR-0015): drums that go round at their own speed, and one that is right. Turns, not radians. */
export interface Drum {
  /** Turns so far. It thumps on every whole one. */
  phase: number;
  /** Turns to one of its own right speed: 1 is right. */
  rate: number;
  /** Turns to one of the first drum's. */
  per: number;
}
const wrap = (x: number) => x - Math.round(x);
/** Does it thump on the way from `was` to `now`? Asked `early` turns of the first drum ahead, for a sound that is a while on its way. */
export const thumps = (was: Drum, now: Drum, early = 0) => Math.floor(now.phase + early * now.per * now.rate) > Math.floor(was.phase + early * was.per * was.rate);
/** How far ahead of the first drum it is, in turns of its own, from -0.5 to 0.5. `lead` is how far that one has gone. */
export const ahead = (d: Drum, lead: number) => wrap(d.phase - lead * d.per);
/** Close enough to sound like one machine, and too narrow to drift through slowly enough to count. */
export const CLOSE = 0.1;
/** Turns of the first drum they have to stay together. */
export const HELD = 2;
/** What a good push leaves of how wrong its speed is. */
const settle = (d: Drum, off: number): Drum => (Math.abs(off) < 0.2 ? { ...d, rate: 1 + (d.rate - 1) * 0.3 } : d);

/** A kick: it thumps now. On the beat, that also knocks its speed most of the way right. */
export function kick(d: Drum, lead: number): Drum {
  const at = { ...d, phase: Math.round(d.phase) };
  const off = ahead(at, lead);
  // Your foot is never quite there: a good one is a bit better than it was.
  return settle(Math.abs(off) < 0.2 ? { ...at, phase: at.phase - off * 0.6 } : at, off);
}
/** Pushed round by hand, by this many turns. */
export const push = (d: Drum, turns: number): Drum => ({ ...d, phase: d.phase + turns });
/** Let go. */
export const letGo = (d: Drum, lead: number): Drum => settle(d, ahead(d, lead));
