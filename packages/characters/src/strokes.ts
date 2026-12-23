import * as THREE from 'three';
import type { DrummingStyle } from '@bb/schema';
import type { HeadStyle } from './head';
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
  /** How much the chest joins in. */
  body: number;
  /** What the head does meanwhile: to the music, not to the sticks. */
  head: HeadStyle;
}

export const STYLES: Record<DrummingStyle, Style> = {
  // Big honest strokes from the elbow.
  street: { raise: [0.1, 0.29, 0.02], tilt: 2, elbow: 1, plain: 0.46, wind: 0.48, hold: 0.12, whip: 0.7, body: 1.5, head: { moves: ['nod', 'nod', 'sway', 'away', 'still'], size: 1, late: 0.12, speed: 8 } },
  // Low and late, mostly wrist; the head does the rest.
  lazy: { raise: [0.12, 0.2, 0.04], tilt: 1.7, elbow: 0.9, plain: 0.42, wind: 0.55, hold: 0, whip: 1, body: 1.9, head: { moves: ['sway', 'roll', 'sink', 'nod', 'away'], size: 1.15, late: 0.25, speed: 6 } },
  // Over the head, sticks tipped right back.
  windmill: { raise: [0.16, 0.48, -0.02], tilt: 2.5, elbow: 1.6, plain: 0.4, wind: 0.56, hold: 0.1, whip: 0.8, body: 1.8, head: { moves: ['bang', 'bang', 'roll', 'sink', 'still'], size: 1, late: 0.05, speed: 11 } },
  // A train: tight, close to the drum, accents flick out to the side.
  shuffle: { raise: [0.2, 0.19, 0.02], tilt: 1.6, elbow: 1.5, plain: 0.36, wind: 0.38, hold: 0, whip: 0.6, body: 1.3, head: { moves: ['sway', 'nod', 'away', 'still'], size: 0.85, late: 0.1, speed: 8 } },
  // Round and loose, the hand floats up and the stick falls out of it.
  swing: { raise: [0.2, 0.27, 0.04], tilt: 1.9, elbow: 1.5, plain: 0.46, wind: 0.62, hold: 0, whip: 1, body: 1.6, head: { moves: ['roll', 'sway', 'away', 'sink'], size: 1.1, late: 0.2, speed: 6 } },
  // Parade drill: forearms up, sticks upright, a freeze, then straight down as one piece.
  parade: { raise: [0.13, 0.33, 0.08], tilt: 1.57, elbow: 1.3, plain: 0.52, wind: 0.44, hold: 0.42, whip: 0.05, body: 0.6, head: { moves: ['still', 'still', 'away', 'nod'], size: 0.5, late: 0.05, speed: 9 } },
  // Popping: jumps to the pose, locks, snaps down.
  pop: { raise: [0.2, 0.28, 0.08], tilt: 2.1, elbow: 2, plain: 0.48, wind: 0.4, hold: 0.48, whip: 0.3, body: 1.1, head: { moves: ['lock', 'lock', 'nod', 'sway', 'still'], size: 1, late: 0, speed: 14 } },
};

/** A joint's way from the drum (`down`) to the top of an accent. It bends by way of `lift`, straight above the drum, so the stick never cuts through it. */
export interface DrumKeys {
  down: THREE.Quaternion;
  lift: THREE.Quaternion;
  high: THREE.Quaternion;
}

const near = new THREE.Quaternion();
const far = new THREE.Quaternion();
/** `k`: 0 on the drum, 1 at the top. A curve through the three poses: it sets off towards `lift` and arrives at `high`. */
function swing(out: THREE.Quaternion, { down, lift, high }: DrumKeys, k: number) {
  const t = clamp(k);
  near.slerpQuaternions(down, lift, t);
  far.slerpQuaternions(lift, high, t);
  out.slerpQuaternions(near, far, t);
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

/** Pose both arms and the chest for this moment. Needs a character built in the `drum` pose. `body` 0 keeps the chest still. */
export function playSticks(rig: Rig, left: Stroke, right: Stroke, body = 1) {
  const style = rig.LeftArm.userData.style as Style | undefined;
  // No instrument, nothing solved.
  if (!style) return;
  const lift = [0, 0];
  ([['Left', left], ['Right', right]] as const).forEach(([side, stroke], i) => {
    const k = strokeShape(style, stroke);
    for (const [part, amount] of [['Arm', k.arm], ['ForeArm', k.fore], ['Hand', k.hand]] as const) {
      const bone = rig[`${side}${part}`];
      swing(bone.quaternion, bone.userData.drum as DrumKeys, amount);
    }
    rig[`${side}Shoulder`].rotation.z = (i ? -1 : 1) * k.arm * 0.2;
    lift[i] = k.arm;
  });
  // The chest opens to the raised arm, but is home again whenever either stick lands.
  const [l, r] = lift as [number, number];
  const still = ease(Math.min(left.since, left.until, right.since, right.until) / 0.12);
  const much = style.body * body;
  const back = Math.max(l, r) * 0.09 * still * much;
  const open = (r - l) * 0.1 * still * much;
  rig.Spine2.rotation.x -= back;
  rig.Spine2.rotation.y += open;
  // The head is not on strings: it stays level while the chest moves under it (head.ts moves it).
  rig.Neck.rotation.x += back;
  rig.Neck.rotation.y -= open;
}
