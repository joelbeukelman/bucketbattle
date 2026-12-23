import * as THREE from 'three';
import type { DrummingStyle } from '@bb/schema';
import type { Rig } from './rig';

/** Where one hand is between two hits. Loudness: about 0.3 a grace tap, 0.6 plain, 1 an accent. */
export interface Stroke {
  /** Seconds since this hand last hit, and until it hits next. */
  since: number;
  until: number;
  /** How loud the next hit is. */
  next: number;
}

/** How somebody plays (docs/characters/DRUMMING.md). Distances are shares of body height. */
export interface Style {
  /** How far the wrist travels for an accent: out to the side, up, forward. */
  raise: [number, number, number];
  /** Stick angle at the top of an accent: 0 level, 1.57 straight up, more is tipped back over the shoulder. */
  tilt: number;
  /** How far out the elbow goes when raised. */
  elbow: number;
  /** Height of a plain hit against an accent. */
  plain: number;
  /** Seconds an accent takes to wind up. */
  wind: number;
  /** Share of the wind-up spent holding still at the top. */
  hold: number;
  /** 0 = arm and stick move as one, 1 = the stick trails far behind the arm both ways. */
  whip: number;
  /** How much the chest and head join in. */
  body: number;
}

export const STYLES: Record<DrummingStyle, Style> = {
  // Big honest strokes from the elbow.
  street: { raise: [0.03, 0.17, 0.0], tilt: 1.75, elbow: 0.6, plain: 0.42, wind: 0.42, hold: 0.12, whip: 0.6, body: 1 },
  // Low and late, mostly wrist; the head does the rest.
  lazy: { raise: [0.05, 0.1, 0.02], tilt: 1.3, elbow: 0.5, plain: 0.38, wind: 0.5, hold: 0, whip: 0.9, body: 1.3 },
  // Over the head, sticks tipped right back.
  windmill: { raise: [0.09, 0.32, -0.02], tilt: 2.3, elbow: 1.3, plain: 0.36, wind: 0.5, hold: 0.1, whip: 0.7, body: 1.2 },
  // A train: tight, close to the drum, accents flick out to the side.
  shuffle: { raise: [0.1, 0.09, 0.0], tilt: 1.35, elbow: 1, plain: 0.3, wind: 0.3, hold: 0, whip: 0.45, body: 0.8 },
  // Round and loose, the hand floats up and the stick falls out of it.
  swing: { raise: [0.11, 0.15, 0.02], tilt: 1.6, elbow: 1, plain: 0.42, wind: 0.6, hold: 0, whip: 1, body: 1 },
  // Parade drill: forearms up, sticks upright, a freeze, then straight down as one piece.
  parade: { raise: [0.11, 0.2, 0.05], tilt: 1.57, elbow: 0.9, plain: 0.5, wind: 0.4, hold: 0.45, whip: 0.05, body: 0.35 },
  // Popping: jumps to the pose, locks, snaps down.
  pop: { raise: [0.1, 0.16, 0.06], tilt: 1.9, elbow: 1.7, plain: 0.45, wind: 0.34, hold: 0.5, whip: 0.25, body: 0.7 },
};

/** A joint's way from the drum (`down`) to the top of an accent, as a turn that can also over- and undershoot. */
export interface DrumKeys {
  down: THREE.Quaternion;
  axis: THREE.Vector3;
  angle: number;
}

export function drumKeys(down: THREE.Quaternion, high: THREE.Quaternion): DrumKeys {
  const q = down.clone().invert().multiply(high);
  if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  const s = Math.sqrt(Math.max(0, 1 - q.w * q.w));
  return { down, axis: s < 1e-5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(q.x, q.y, q.z).divideScalar(s), angle: 2 * Math.acos(Math.min(1, q.w)) };
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
/** The way down, `x` = share of the drop still to go: gathers speed, and is fastest as it lands. */
const drop = (x: number) => 1 - (1 - clamp(x)) ** 2;

/** How high a hit is taken from: height is loudness. Hits close together leave no time to go far. */
function heightOf(style: Style, { next, since, until }: Stroke) {
  const want = next >= 0.6 ? style.plain + ((next - 0.6) / 0.4) * (1 - style.plain) : 0.12 + clamp((next - 0.3) / 0.3) * (style.plain - 0.12);
  return want * Math.min(1, (since + until) / (0.12 + want * 0.3));
}

/** How far each part of the arm is from the drum, 0 = the stick is on it. All are exactly 0 at a hit, so picture and sound agree. */
export function strokeShape(style: Style, s: Stroke): { arm: number; fore: number; hand: number } {
  const gap = s.since + s.until;
  const height = heightOf(style, s);
  const down = Math.min(gap * 0.4, 0.09 + height * 0.05);
  const wind = Math.max(down * 1.5, Math.min(gap, style.wind * (0.5 + height * 0.5)));
  // 0 when the arm sets off, 1 when it starts down.
  const along = clamp(1 - (s.until - down) / (wind - down));
  const top = 1 - style.hold;
  const rise = (late: number) => ease((along - late * top) / (top * (1 - late)));
  // The stick bounces off the head and hovers until it is needed.
  const hover = Math.min(0.16, style.plain * 0.4);
  const bounce = hover * (1 - Math.exp(-s.since * 16) * Math.cos(s.since * 26));
  const settle = hover * 0.6 * ease(s.since / 0.16);

  const lead = rise(0);
  const tail = rise(0.35 * style.whip);
  // Arm first both ways. The stick waits, hangs from the rising hand, tips back, then cracks down last.
  const to = (from: number, r: number) => from + (height - from) * r;
  return {
    arm: to(settle, lead) * drop(s.until / (down * (1 + style.whip * 0.5))),
    fore: to(settle, rise(0.12 * style.whip)) * drop(s.until / (down * (1 + style.whip * 0.2))),
    hand: (to(bounce, tail) - style.whip * 0.5 * height * lead * (1 - tail)) * drop(s.until / (down * (1 - style.whip * 0.35))),
  };
}

const turn = new THREE.Quaternion();

/** Pose both arms, chest and head for this moment. Needs a character built in the `drum` pose. `body` 0 keeps the chest still. */
export function playSticks(rig: Rig, left: Stroke, right: Stroke, body = 1) {
  const style = rig.LeftArm.userData.style as Style | undefined;
  // No instrument, nothing solved.
  if (!style) return;
  const lift = [0, 0];
  ([['Left', left], ['Right', right]] as const).forEach(([side, stroke], i) => {
    const k = strokeShape(style, stroke);
    for (const [part, amount] of [['Arm', k.arm], ['ForeArm', k.fore], ['Hand', k.hand]] as const) {
      const bone = rig[`${side}${part}`];
      const keys = bone.userData.drum as DrumKeys;
      bone.quaternion.copy(keys.down).multiply(turn.setFromAxisAngle(keys.axis, keys.angle * amount));
    }
    rig[`${side}Shoulder`].rotation.z = (i ? -1 : 1) * k.arm * 0.2;
    lift[i] = k.arm;
  });
  // The chest opens to the raised arm, but is home again whenever either stick lands.
  const [l, r] = lift as [number, number];
  const still = ease(Math.min(left.since, left.until, right.since, right.until) / 0.12);
  const much = style.body * body;
  rig.Spine2.rotation.x -= Math.max(l, r) * 0.09 * still * much;
  rig.Spine2.rotation.y += (r - l) * 0.1 * still * much;
  // Chin up with the sticks, down with the hit.
  const hit = Math.exp(-Math.min(left.since, right.since) / 0.09);
  rig.Neck.rotation.x += (hit * 0.1 - Math.max(l, r) * 0.12) * much;
  rig.Head.rotation.x += hit * 0.1 * much;
  rig.Head.rotation.z += (l - r) * 0.08 * much;
}
