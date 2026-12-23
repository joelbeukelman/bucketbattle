import type { Rig } from './rig';

/** What a head does to music. None of it knows what the hands are playing. */
const { sin, cos, PI, tanh } = Math;
/** Down quickly, up slowly, once per unit of `x`. 0 to 1. */
const dip = (x: number) => 0.5 - 0.5 * cos(2 * PI * (x - Math.floor(x)) ** 0.75);

type Turn = [pitch: number, yaw: number, roll: number];
/** `b` counts beats, `s` is the side this one leans to: 1 or -1. Positive pitch is chin down. */
const MOVES = {
  /** Slow nod, once every two beats. */
  nod: (b, s) => [dip(b / 2) * 0.24 - 0.08, s * 0.08, s * 0.05],
  /** Ear to shoulder and back over a bar. */
  sway: (b, s) => [sin(PI * b) * 0.03, s * sin((PI * b) / 2 - 0.8) * 0.12, s * sin((PI * b) / 2) * 0.21],
  /** Round and round, slowly. */
  roll: (b, s) => [cos((PI * b) / 2) * 0.13, s * sin((PI * b) / 2) * 0.28, s * sin((PI * b) / 2 - 0.6) * 0.13],
  /** Chin up, gaze off to one side. */
  away: (b, s) => [-0.17 + sin((PI * b) / 4) * 0.03, s * 0.42, s * 0.1 + sin((PI * b) / 2) * 0.03],
  /** Head down and tilted: deep in it. */
  sink: (b, s) => [0.17 + dip(b / 2) * 0.05, s * 0.14, s * 0.16],
  /** Next to nothing: listening. */
  still: (_, s) => [0, s * 0.05, s * 0.07],
  /** Headbanging, half time. */
  bang: (b, s) => [dip(b / 2) * 0.46 - 0.12, s * 0.06, s * 0.05],
  /** One side, lock, the other side, lock. */
  lock: (b, s) => [0.02, s * tanh(4 * sin((PI * b) / 2)) * 0.27, s * -tanh(4 * sin((PI * b) / 2 - 0.5)) * 0.07],
} satisfies Record<string, (b: number, s: number) => Turn>;

export interface HeadStyle {
  /** What this head likes to do; more often if listed twice. */
  moves: (keyof typeof MOVES)[];
  size: number;
  /** Beats behind the music. */
  late: number;
  /** How fast it gets where it is going: 6 floats, 16 snaps. */
  speed: number;
}
const CALM: HeadStyle = { moves: ['nod', 'sway', 'still', 'away'], size: 0.8, late: 0.12, speed: 8 };

/** Beats before a head may turn to something else, and how long that takes. */
const PHRASE = 4;
const BLEND = 1.5;
/** Everybody's: big enough to read beside the arms. */
const SIZE = 1.4;
/** Radians a second. Keeps a restarted count from jerking anyone's head. */
const FASTEST = 3.2;

export interface Music {
  /** Quarter notes counted so far. May jump: a new round, a new track. */
  beats: number;
  /** How much they feel it, 0 to 1. */
  amount: number;
}

/** A head with a mind of its own. Call every frame; without `music` it settles. */
export function createHead(rand: () => number) {
  const at = [0, 0, 0];
  const speed = [0, 0, 0];
  const phase = [rand() * 9, rand() * 9, rand() * 9] as const;
  let clock = rand() * PHRASE;
  let heard: number | null = null;
  let time = 0;
  type Phrase = { move: keyof typeof MOVES; side: number; size: number; from: number };
  let now: Phrase = { move: 'still', side: rand() < 0.5 ? 1 : -1, size: 1, from: 0 };
  let before = now;

  return (rig: Rig, dt: number, music: Music | null) => {
    const style = (rig.LeftArm.userData.style as { head: HeadStyle } | undefined)?.head ?? CALM;
    time += dt;
    const goal = [0, 0, 0];
    if (music) {
      const passed = heard === null ? 0 : music.beats - heard;
      // After a jump, carry on from here but in step with the new beat.
      clock = passed >= 0 && passed < 1 && heard !== null ? clock + passed : Math.floor(clock) + 1 + (music.beats - Math.floor(music.beats));
      if (heard === null) now = { ...now, from: -9 };
      if (clock - now.from > PHRASE + now.side * 0.5) {
        const others = style.moves.filter((m) => m !== now.move);
        before = now;
        // Sometimes more of the same, but never the same size twice.
        const move = rand() < 0.2 || !others.length ? now.move : others[Math.floor(rand() * others.length)]!;
        now = { move, side: rand() < 0.65 ? -now.side : now.side, size: 0.7 + rand() * 0.5, from: clock };
      }
      const b = clock - style.late;
      const x = Math.min(1, (clock - now.from) / BLEND);
      const mix = x * x * (3 - 2 * x);
      const [a, c] = [MOVES[before.move](b, before.side), MOVES[now.move](b, now.side)];
      for (const i of [0, 1, 2] as const) goal[i] = (a[i] * before.size * (1 - mix) + c[i] * now.size * mix) * style.size * SIZE * music.amount;
      // A slow wander underneath, in no time signature.
      goal[1]! += (sin(time * 0.83 + phase[0]) + sin(time * 0.51 + phase[1])) * 0.045 * music.amount;
      goal[2]! += sin(time * 0.67 + phase[2]) * 0.04 * music.amount;
    }
    heard = music?.beats ?? null;
    // A head has weight: it is pulled along, never placed.
    const w = style.speed;
    for (let left = dt; left > 1e-6; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      for (const i of [0, 1, 2]) speed[i]! += (w * w * (goal[i]! - at[i]!) - 1.7 * w * speed[i]!) * h;
      const calm = Math.min(1, FASTEST / Math.max(1e-6, Math.hypot(...speed)));
      for (const i of [0, 1, 2]) at[i]! += (speed[i]! *= calm) * h;
    }
    // The neck takes part of every turn.
    const [pitch, yaw, roll] = at as Turn;
    rig.Neck.rotation.x += pitch * 0.45;
    rig.Head.rotation.x += pitch * 0.55;
    rig.Neck.rotation.y += yaw * 0.4;
    rig.Head.rotation.y += yaw * 0.6;
    rig.Neck.rotation.z += roll * 0.35;
    rig.Head.rotation.z += roll * 0.65;
  };
}
