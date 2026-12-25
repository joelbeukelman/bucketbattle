import { CURB_HEIGHT, type WorldLayout } from '@bb/world';
import type { ExtraDef } from '@bb/schema';
import { armsFor, extraFor, PACE, petFor } from './extras';
import { BOARD, type Look, type Stance } from './people';
import { COLLAR, type PetStance } from './pets';

/**
 * People going about their day on the pavements, some with dogs, and cats by the doors (ADR-0017). They are there from the start,
 * before any corner wakes up: the city was never empty, it just wasn't listening yet.
 */

/** A path once round a block, along the middle of its pavement and around what stands on it. */
export interface Round {
  /** Points every STEP metres. */
  pts: [number, number][];
  length: number;
}
const STEP = 0.5;

export interface Walker extends Stance {
  look: Look & { kind: ExtraDef };
  round: Round;
  /** Metres along the round. */
  s: number;
  dir: 1 | -1;
  speed: number;
  /** Seconds stood still: on the phone, or the dog found something. */
  wait: number;
  /** Sideways, to let you by. */
  aside: number;
  phase: number;
  pet: PetStance | null;
}
export interface Lounger extends PetStance {
  home: [number, number];
  facing: number;
  phase: number;
}

/** Life-size next to the drummers, as the crowd is. */
export const LIFE = 1.32;

interface Sources {
  layout: WorldLayout;
  sidewalk: number;
  /** Where nobody walks through: the drummers. */
  keepOut: [number, number][];
}

/** One round of every block, steering round whatever stands on the pavement. */
export function roundsOf({ layout, sidewalk, keepOut }: Sources): Round[] {
  const inset = sidewalk / 2;
  const reach = Math.max(0.1, sidewalk / 2 - 0.4);
  return layout.blocks.map(({ outer: r }) => {
    const near = layout.colliders.filter((c) => c.x < r.x + r.w + 1 && c.x + c.w > r.x - 1 && c.z < r.z + r.d + 1 && c.z + c.d > r.z - 1);
    const trees = layout.trees.filter((t) => t.x > r.x - 1 && t.x < r.x + r.w + 1 && t.z > r.z - 1 && t.z < r.z + r.d + 1);
    const room = (x: number, z: number) =>
      Math.min(
        ...near.map((c) => Math.hypot(x - Math.max(c.x, Math.min(x, c.x + c.w)), z - Math.max(c.z, Math.min(z, c.z + c.d)))),
        ...trees.map((t) => Math.hypot(x - t.x, z - t.z) - 0.25),
        ...keepOut.map(([kx, kz]) => Math.hypot(x - kx, z - kz) - 1.3),
        9,
      );
    // Corners of the path, clockwise, and the way into the block from each side.
    const [x0, z0, x1, z1] = [r.x + inset, r.z + inset, r.x + r.w - inset, r.z + r.d - inset];
    const sides: [number, number, number, number, number, number][] = [
      [x0, z0, x1, z0, 0, 1],
      [x1, z0, x1, z1, -1, 0],
      [x1, z1, x0, z1, 0, -1],
      [x0, z1, x0, z0, 1, 0],
    ];
    const base: { x: number; z: number; nx: number; nz: number }[] = [];
    for (const [ax, az, bx, bz, nx, nz] of sides) {
      const len = Math.hypot(bx - ax, bz - az);
      for (let d = 0; d < len; d += STEP) base.push({ x: ax + ((bx - ax) * d) / len, z: az + ((bz - az) * d) / len, nx, nz });
    }
    const offsets = base.map(({ x, z, nx, nz }) => {
      let best = 0;
      let most = -Infinity;
      for (const o of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1].map((k) => k * reach)) {
        const clear = room(x + nx * o, z + nz * o);
        // Good enough is good enough: keep to the middle.
        if (clear > 0.45) return o;
        if (clear > most) [best, most] = [o, clear];
      }
      return best;
    });
    // No zigzags.
    let smooth = offsets;
    for (let pass = 0; pass < 3; pass++) smooth = smooth.map((o, i) => (smooth.at(i - 1)! + o * 2 + smooth[(i + 1) % smooth.length]!) / 4);
    return { pts: base.map(({ x, z, nx, nz }, i) => [x + nx * smooth[i]!, z + nz * smooth[i]!]), length: base.length * STEP };
  });
}

/** Where along a round `s` is, and which way the path goes there. */
export function along(round: Round, s: number): { x: number; z: number; dx: number; dz: number } {
  const n = round.pts.length;
  const k = (((s / STEP) % n) + n) % n;
  const i = Math.floor(k);
  const [a, b] = [round.pts[i]!, round.pts[(i + 1) % n]!];
  const f = k - i;
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, dx: b[0] - a[0], dz: b[1] - a[1] };
}

/** About two a block, at most `most`, never the same two twice. */
export function walkersOf(rounds: Round[], seed: number, most = 22): Walker[] {
  const out: Walker[] = [];
  rounds.forEach((round, b) => {
    const many = round.length > 60 ? 3 : 2;
    for (let j = 0; j < many && out.length < most; j++) {
      const n = seed + b * 53 + j * 17;
      const look = extraFor('street', n);
      const r = (k: number) => {
        const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      const activity = look.kind.activity;
      out.push({
        x: 0, y: CURB_HEIGHT, z: 0, heading: 0, scale: LIFE, armL: 0, armR: 0, legs: 0,
        look, round, s: r(1) * round.length, dir: r(2) < 0.5 ? 1 : -1, speed: PACE[activity] * (0.9 + r(3) * 0.2), wait: 0, aside: 0, phase: r(4) * 9,
        pet: activity === 'dog' ? { x: 0, y: CURB_HEIGHT, z: 0, heading: 0, scale: LIFE, legs: 0, wag: 0, look: 0, pose: 0, pet: petFor('walk', n) } : null,
      });
    }
  });
  return out;
}

/** A cat or a sleepy dog by a door on most blocks, on the pavement against the building. */
export function loungersOf({ layout, sidewalk }: Sources, seed: number): Lounger[] {
  const out: Lounger[] = [];
  layout.blocks.forEach((b, i) => {
    if ((seed + i) % 4 === 3) return;
    const fronts = b.lots.filter((l) => l.kind === 'building' && (l.rect.z === b.interior.z || l.rect.z + l.rect.d === b.interior.z + b.interior.d));
    const lot = fronts[(seed + i * 7) % Math.max(1, fronts.length)];
    if (!lot) return;
    const north = lot.rect.z === b.interior.z;
    const x = lot.rect.x + lot.rect.w * 0.3;
    const z = north ? lot.rect.z - Math.min(0.45, sidewalk * 0.2) : lot.rect.z + lot.rect.d + Math.min(0.45, sidewalk * 0.2);
    if (layout.colliders.some((c) => x > c.x - 0.3 && x < c.x + c.w + 0.3 && z > c.z - 0.3 && z < c.z + c.d + 0.3)) return;
    const facing = north ? Math.PI : 0;
    out.push({ x, y: CURB_HEIGHT, z, heading: facing + 0.6, facing, scale: LIFE, legs: 0, wag: 0, look: 0, pose: 2, pet: petFor('stoop', seed + i * 31), home: [x, z], phase: i * 1.7 });
  });
  return out;
}

const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/** Once a frame. `you`: the player, whom everybody steps around. */
export function stepStreet(walkers: Walker[], loungers: Lounger[], dt: number, now: number, you: { x: number; z: number }, reduced: boolean) {
  for (const w of walkers) {
    const activity = w.look.kind.activity;
    const close = Math.hypot(w.x - you.x, w.z - you.z);
    if (w.wait > 0) w.wait -= dt;
    else {
      // You're in the way: slow down and step round.
      w.s += w.dir * w.speed * dt * (close < 1.6 ? 0.5 : 1);
      const stops = activity === 'phone' ? 0.05 : activity === 'dog' ? 0.06 : activity === 'book' ? 0.03 : 0;
      if (Math.random() < stops * dt) w.wait = 1.5 + Math.random() * 3;
    }
    const at = along(w.round, w.s);
    const len = Math.hypot(at.dx, at.dz) || 1;
    const [fx, fz] = [(at.dx / len) * w.dir, (at.dz / len) * w.dir];
    // Sideways is to the walker's left; step whichever way takes them further from you.
    const side = (you.x - at.x) * -fz + (you.z - at.z) * fx > 0 ? -1 : 1;
    w.aside += ((close < 1.6 ? side * 0.6 : 0) - w.aside) * Math.min(1, dt * 4);
    w.x = at.x - fz * w.aside;
    w.z = at.z + fx * w.aside;
    w.heading = turnTo(w.heading, Math.atan2(fx, fz), Math.min(1, dt * 8));
    const moving = w.wait <= 0;
    const rideOn = activity === 'skate';
    const lift = rideOn ? BOARD * LIFE * w.look.size : 0;
    const swing = moving && !reduced ? Math.sin(now * w.speed * (activity === 'jog' ? 3.6 : 4.4) + w.phase) : 0;
    const stride = rideOn ? 0 : activity === 'jog' ? 0.85 : activity === 'cane' ? 0.4 : 0.6;
    w.legs = swing * stride;
    w.y = CURB_HEIGHT + lift + Math.abs(swing) * (activity === 'jog' ? 0.09 : 0.04);
    const idle = Math.sin(now * 1.1 + w.phase) * 0.08;
    [w.armL, w.armR] = armsFor(activity, moving ? -swing * 0.55 : idle, moving ? swing * 0.55 : -idle, swing);
    if (w.pet) follow(w, w.pet, dt, now, moving, reduced);
  }
  for (const c of loungers) {
    const close = Math.hypot(c.x - you.x, c.z - you.z);
    // Wake up and watch you go by.
    const want = close < 2.2 ? 1 : 2;
    c.pose += (want - c.pose) * Math.min(1, dt * 3);
    const toYou = Math.atan2(you.x - c.x, you.z - c.z) - c.heading;
    c.look = close < 4 ? Math.max(-1, Math.min(1, Math.atan2(Math.sin(toYou), Math.cos(toYou)))) : Math.sin(now * 0.3 + c.phase) * 0.4;
    c.wag = reduced ? 0 : Math.sin(now * (c.pet.def.kind === 'cat' ? 1.3 : 6) + c.phase) * (c.pet.def.kind === 'cat' ? 0.35 : close < 3 ? 0.6 : 0.15);
  }
}

/** A dog on a lead: a little behind and to the side, sitting when its walker stops. */
function follow(w: Walker, d: PetStance, dt: number, now: number, moving: boolean, reduced: boolean) {
  const behind = along(w.round, w.s - w.dir * 1.15);
  const len = Math.hypot(behind.dx, behind.dz) || 1;
  const [fx, fz] = [(behind.dx / len) * w.dir, (behind.dz / len) * w.dir];
  const [tx, tz] = [behind.x - fz * (w.aside - 0.35), behind.z + fx * (w.aside - 0.35)];
  const far = Math.hypot(tx - d.x, tz - d.z);
  if (far > 4) Object.assign(d, { x: tx, z: tz });
  else {
    d.x += (tx - d.x) * Math.min(1, dt * 5);
    d.z += (tz - d.z) * Math.min(1, dt * 5);
  }
  d.heading = turnTo(d.heading, moving ? Math.atan2(fx, fz) : Math.atan2(w.x - d.x, w.z - d.z), Math.min(1, dt * 7));
  d.pose += ((moving ? 0 : 1) - d.pose) * Math.min(1, dt * 3);
  d.legs = moving && !reduced ? Math.sin(now * w.speed * 9 + w.phase) * 0.6 : 0;
  d.wag = reduced ? 0 : Math.sin(now * 9 + w.phase) * 0.5;
  d.look = moving ? 0 : Math.sin(now * 0.7 + w.phase) * 0.5;
}

/** The two ends of a lead, in city metres: the walker's right hand and the dog's collar. */
export function leadOf(w: Walker): [number, number, number, number, number, number] | null {
  const d = w.pet;
  if (!d || w.scale <= 0.01) return null;
  const k = w.scale * w.look.size;
  // The right arm hangs from y 1.1, 0.48 long, at x -0.28, turned by armR.
  const [hx, hy, hz] = [-0.3 * k, (1.1 - 0.5 * Math.cos(w.armR)) * k, -0.5 * Math.sin(w.armR) * k];
  const [sin, cos] = [Math.sin(w.heading), Math.cos(w.heading)];
  const [cy, cz] = [COLLAR[0] * d.pet.def.height * d.scale, COLLAR[1] * d.pet.def.length * d.scale];
  const [ps, pc] = [Math.sin(d.heading), Math.cos(d.heading)];
  return [w.x + hx * cos + hz * sin, w.y + hy, w.z - hx * sin + hz * cos, d.x + cz * ps, d.y + cy, d.z + cz * pc];
}
