import * as THREE from 'three';
import type { Rig } from './rig';
import type { Style } from './strokes';

/** What the head and chest do to music. They choose for themselves, apart from each other and from the hands. */
const { sin, cos, PI, tanh } = Math;
/** Down quickly, up slowly, once per unit of `x`. 0 to 1. */
const dip = (x: number) => 0.5 - 0.5 * cos(2 * PI * (x - Math.floor(x)) ** 0.75);

type Turn = [pitch: number, yaw: number, roll: number];
/** `b` counts beats, `s` is the side this one leans to: 1 or -1. Positive pitch is forward and down. */
type Moves = Record<string, (b: number, s: number) => Turn>;
const HEAD = {
  /** Slow nod, once every two beats. */
  nod: (b, s) => [dip(b / 2) * 0.34 - 0.11, s * 0.11, s * 0.07],
  /** Ear to shoulder and back over a bar. */
  sway: (b, s) => [sin(PI * b) * 0.04, s * sin((PI * b) / 2 - 0.8) * 0.17, s * sin((PI * b) / 2) * 0.29],
  /** Round and round, slowly. */
  roll: (b, s) => [cos((PI * b) / 2) * 0.18, s * sin((PI * b) / 2) * 0.39, s * sin((PI * b) / 2 - 0.6) * 0.18],
  /** Chin up, gaze off to one side. */
  away: (b, s) => [-0.24 + sin((PI * b) / 4) * 0.04, s * 0.59, s * 0.14 + sin((PI * b) / 2) * 0.04],
  /** Head down and tilted: deep in it. */
  sink: (b, s) => [0.24 + dip(b / 2) * 0.07, s * 0.2, s * 0.22],
  /** Next to nothing: listening. */
  still: (_, s) => [0, s * 0.07, s * 0.1],
  /** Headbanging, half time. */
  bang: (b, s) => [dip(b / 2) * 0.64 - 0.17, s * 0.08, s * 0.07],
  /** One side, lock, the other side, lock. */
  lock: (b, s) => [0.03, s * tanh(4 * sin((PI * b) / 2)) * 0.38, s * -tanh(4 * sin((PI * b) / 2 - 0.5)) * 0.1],
} satisfies Moves;
const CHEST = {
  /** Forward and back over two beats. */
  rock: (b, s) => [sin(PI * b) * 0.09, s * 0.04, 0],
  /** Side to side over a bar. */
  sway: (b, s) => [0.02, s * sin((PI * b) / 2 + 0.6) * 0.06, s * sin((PI * b) / 2) * 0.11],
  /** One shoulder forward, then the other. */
  twist: (b, s) => [0.02, s * sin((PI * b) / 2) * 0.2, s * sin((PI * b) / 2 - 0.7) * 0.03],
  /** Leans into the drum and stays there. */
  hunch: (b, s) => [0.13 + dip(b / 2) * 0.03, s * 0.06, s * 0.04],
  /** Leans back, chest out. */
  proud: (b, s) => [-0.12 + dip(b / 2) * 0.03, s * 0.08, 0],
  /** Small dips on the beat. */
  bounce: (b, s) => [dip(b) * 0.07 - 0.02, s * 0.05, s * 0.03],
  still: (_, s) => [0, s * 0.03, 0],
  /** Snaps to one side, holds, snaps to the other. */
  lock: (b, s) => [0.02, s * tanh(4 * sin((PI * b) / 2 + 0.8)) * 0.16, s * tanh(4 * sin((PI * b) / 2 + 0.4)) * 0.05],
} satisfies Moves;

export interface FeelStyle<M> {
  /** What it likes to do; more often if listed twice. */
  moves: M[];
  size: number;
  /** Beats behind the music. */
  late: number;
  /** How fast it gets where it is going: 6 floats, 14 snaps. */
  speed: number;
}
export type HeadStyle = FeelStyle<keyof typeof HEAD>;
export type ChestStyle = FeelStyle<keyof typeof CHEST>;
const CALM: HeadStyle = { moves: ['nod', 'sway', 'still', 'away'], size: 0.8, late: 0.12, speed: 8 };

/** Beats it takes to turn from one move to the next. */
const BLEND = 1.5;
/** Radians a second. Keeps a restarted count from jerking anyone about. */
const FASTEST = 3.2;

export interface Music {
  /** Quarter notes counted so far. May jump: a new round, a new track. */
  beats: number;
  /** How much they feel it, 0 to 1. */
  amount: number;
}

/** A part of the body with a mind of its own. `phrase` is how many beats before it may turn to something else, `wander` how far it drifts in no time signature. */
function createFeel<M extends string>(rand: () => number, table: Record<M, (b: number, s: number) => Turn>, phrase: number, wander: number) {
  const at: Turn = [0, 0, 0];
  const speed: Turn = [0, 0, 0];
  const phase = [rand() * 9, rand() * 9, rand() * 9, rand() * 9] as const;
  let clock = rand() * phrase;
  let heard: number | null = null;
  let time = 0;
  type Phrase = { move: M; side: number; size: number; from: number };
  let now: Phrase = { move: 'still' as M, side: rand() < 0.5 ? 1 : -1, size: 1, from: 0 };
  let before = now;

  /** `pull`: something else tugging at it. */
  return (dt: number, style: FeelStyle<M>, music: Music | null, pull?: Turn): Turn => {
    time += dt;
    const goal: Turn = [0, 0, 0];
    if (music) {
      const passed = heard === null ? 0 : music.beats - heard;
      // After a jump, carry on from here but in step with the new beat.
      clock = passed >= 0 && passed < 1 && heard !== null ? clock + passed : Math.floor(clock) + 1 + (music.beats - Math.floor(music.beats));
      if (heard === null) now = { ...now, from: -99 };
      if (clock - now.from > phrase + now.side * 0.5) {
        const others = style.moves.filter((m) => m !== now.move);
        before = now;
        // Sometimes more of the same, but never the same size twice.
        const move = rand() < 0.2 || !others.length ? now.move : others[Math.floor(rand() * others.length)]!;
        now = { move, side: rand() < 0.65 ? -now.side : now.side, size: 0.7 + rand() * 0.5, from: clock };
      }
      const b = clock - style.late;
      const x = Math.min(1, (clock - now.from) / BLEND);
      const mix = x * x * (3 - 2 * x);
      const [a, c] = [table[before.move](b, before.side), table[now.move](b, now.side)];
      for (const i of [0, 1, 2] as const) goal[i] = ((a[i] * before.size * (1 - mix) + c[i] * now.size * mix) * style.size + (pull?.[i] ?? 0)) * music.amount;
      goal[0] += sin(time * 0.71 + phase[3]) * wander * 0.4 * music.amount;
      goal[1] += (sin(time * 0.83 + phase[0]) + sin(time * 0.51 + phase[1])) * wander * music.amount;
      goal[2] += sin(time * 0.67 + phase[2]) * wander * 0.9 * music.amount;
    }
    heard = music?.beats ?? null;
    // It has weight: it is pulled along, never placed.
    const w = style.speed;
    for (let left = dt; left > 1e-6; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      for (const i of [0, 1, 2] as const) speed[i] += (w * w * (goal[i] - at[i]) - 1.7 * w * speed[i]) * h;
      const calm = Math.min(1, FASTEST / Math.max(1e-6, Math.hypot(...speed)));
      for (const i of [0, 1, 2] as const) at[i] += (speed[i] *= calm) * h;
    }
    return at;
  };
}

const was = new THREE.Quaternion();
const moved = new THREE.Quaternion();
const some = new THREE.Quaternion();
const IDENTITY = new THREE.Quaternion();
const [upper, fore, hand, fix] = [0, 1, 2, 3].map(() => new THREE.Quaternion()) as [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
const [shoulder, elbow, wrist, goal, along, out] = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];

/**
 * The chest has turned by `moved` (its old space seen from its new one): bend shoulder, elbow and wrist so the hand
 * stays where it was. `hold` 1 keeps it exactly there, 0 lets it ride along.
 */
function keepHand(rig: Rig, side: 'Left' | 'Right', hold: number) {
  const [s, a, f, h] = [rig[`${side}Shoulder`], rig[`${side}Arm`], rig[`${side}ForeArm`], rig[`${side}Hand`]];
  // Where everything is, in chest space.
  upper.copy(s.quaternion).multiply(a.quaternion);
  fore.copy(upper).multiply(f.quaternion);
  hand.copy(fore).multiply(h.quaternion);
  shoulder.copy(a.position).applyQuaternion(s.quaternion).add(s.position);
  elbow.copy(f.position).applyQuaternion(upper).add(shoulder);
  wrist.copy(h.position).applyQuaternion(fore).add(elbow);
  some.slerpQuaternions(IDENTITY, moved, hold);
  goal.copy(wrist).applyQuaternion(some);
  hand.premultiply(some);

  const [la, lf] = [f.position.length(), h.position.length()];
  along.copy(goal).sub(shoulder);
  const reach = THREE.MathUtils.clamp(along.length(), Math.abs(la - lf) + 1e-4, la + lf - 1e-4);
  along.normalize();
  out.copy(elbow).sub(shoulder);
  out.addScaledVector(along, -out.dot(along)).normalize();
  const c = THREE.MathUtils.clamp((la * la + reach * reach - lf * lf) / (2 * la * reach), -1, 1);
  const bent = along.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c));
  // The least turn that gets each bone there, so nothing twists.
  fix.setFromUnitVectors(out.copy(elbow).sub(shoulder).normalize(), bent);
  upper.premultiply(fix);
  goal.copy(along).multiplyScalar(reach).addScaledVector(bent, -la).normalize();
  fix.setFromUnitVectors(out.copy(wrist).sub(elbow).normalize(), goal);
  fore.premultiply(fix);
  a.quaternion.copy(s.quaternion).invert().multiply(upper);
  f.quaternion.copy(upper).invert().multiply(fore);
  h.quaternion.copy(fore).invert().multiply(hand);
}

/** Head and chest, moving to the music. Call every frame after posing the arms; without `music` they settle. */
export function createBody(rand: () => number) {
  const head = createFeel(rand, HEAD, 4, 0.045);
  // Longer phrases than the head, so the two never change together.
  const chest = createFeel(rand, CHEST, 6, 0.022);
  return (rig: Rig, dt: number, music: Music | null) => {
    const { style, lift } = rig.LeftArm.userData as { style?: Style; lift?: [number, number] };
    if (style && lift) {
      const [l, r] = lift;
      // Big swings tug at the chest, late and never quite the same: it is on its way somewhere else.
      const tug = style.chest.size;
      const [pitch, yaw, roll] = chest(dt, style.chest, music, [-Math.max(l, r) * 0.05 * tug, (r - l) * 0.07 * tug, 0]);
      if (Math.abs(pitch) + Math.abs(yaw) + Math.abs(roll) > 1e-5) {
        const bone = rig.Spine2;
        was.copy(bone.quaternion);
        const at = bone.rotation;
        at.set(at.x + pitch, at.y + yaw, at.z + roll);
        moved.copy(bone.quaternion).invert().multiply(was);
        // A hand near the drum stays with the drum. A raised one goes with the body.
        keepHand(rig, 'Left', 1 - THREE.MathUtils.smoothstep(l, 0.1, 0.7));
        keepHand(rig, 'Right', 1 - THREE.MathUtils.smoothstep(r, 0.1, 0.7));
        // The head stays level on top.
        rig.Neck.rotation.x -= pitch * 0.85;
        rig.Neck.rotation.y -= yaw * 0.85;
        rig.Neck.rotation.z -= roll * 0.7;
      }
    }
    // The neck takes part of every turn.
    const [pitch, yaw, roll] = head(dt, style?.head ?? CALM, music);
    rig.Neck.rotation.x += pitch * 0.45;
    rig.Head.rotation.x += pitch * 0.55;
    rig.Neck.rotation.y += yaw * 0.4;
    rig.Head.rotation.y += yaw * 0.6;
    rig.Neck.rotation.z += roll * 0.35;
    rig.Head.rotation.z += roll * 0.65;
  };
}
