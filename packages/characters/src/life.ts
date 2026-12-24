import * as THREE from 'three';
import { MOODS, REST, setFace, type Face, type Mood } from './face';
import { rng } from './geometry';
import { createBody, type Music } from './feel';
import type { BoneName, Rig } from './rig';

type Turn = [x: number, y: number, z: number];
interface Move {
  seconds: number;
  /** Expression worn while it lasts. */
  mood?: Mood;
  face?: (t: number) => Partial<Face>;
  /** Uses the arms, so it can't play while drumming. */
  arms?: boolean;
  /** Where the arm and hand joints go, `t` seconds in. Blended over the pose. */
  hold?: (t: number) => Partial<Record<BoneName, Turn>>;
  /** Added on top of the pose. */
  lean?: (t: number) => Partial<Record<BoneName, Turn>>;
  /** Height off the ground, in hip heights. */
  hop?: (t: number) => number;
}

const { sin, abs, max, PI } = Math;
/** Bones face forward (+z); the character's left is +x. A raised arm turns about z, a bent elbow about x. */
const MOVES = {
  wave: {
    seconds: 1.7, mood: 'happy', arms: true,
    hold: (t) => ({ RightShoulder: [0, 0, -0.26], RightArm: [-0.25, 0, -1.55], RightForeArm: [0, 0, -1.1 + sin(t * 13) * 0.36], RightHand: [0, 0, sin(t * 13 - 0.7) * 0.3] }),
    lean: () => ({ Head: [0, 0, 0.12], Spine: [0, 0, 0.07] }),
  },
  cheer: {
    seconds: 1.5, mood: 'thrilled', arms: true,
    hold: (t) => ({ LeftShoulder: [0, 0, 0.34], RightShoulder: [0, 0, -0.3], LeftArm: [-0.4, 0, 1.95 + sin(t * 12) * 0.14], RightArm: [-0.4, 0, -1.7 - sin(t * 12 + 0.6) * 0.14], LeftForeArm: [-0.2, 0, 0.5 - sin(t * 12) * 0.2], RightForeArm: [-0.2, 0, -0.95 + sin(t * 12 + 0.6) * 0.2] }),
    lean: () => ({ Spine: [-0.1, 0, 0], Head: [-0.18, 0, 0] }),
    hop: (t) => (t > 0.12 && t < 1.12 ? abs(sin((t - 0.12) * PI * 2)) * 0.2 : 0),
  },
  pump: {
    seconds: 0.95, mood: 'thrilled', arms: true,
    hold: (t) => ({ RightShoulder: [0, 0, -0.15], RightArm: [-0.9 + max(0, sin(t * 7)) * 1.0, 0, -0.25], RightForeArm: [-2.1, 0, 0] }),
    lean: (t) => ({ Spine: [max(0, sin(t * 7)) * 0.12, -0.15, 0], Head: [max(0, sin(t * 7)) * 0.15, 0, 0] }),
  },
  airdrum: {
    seconds: 2.4, mood: 'groove', arms: true,
    hold: (t) => {
      const l = max(0, sin(t * 21)) * 0.75;
      const r = max(0, sin(t * 21 + PI)) * 0.75;
      return { LeftArm: [-0.35 - l * 0.25, 0, 0.3], RightArm: [-0.35 - r * 0.25, 0, -0.3], LeftForeArm: [-1.05 - l, 0, -0.25], RightForeArm: [-1.05 - r, 0, 0.25], LeftHand: [-l * 0.5, 0, 0], RightHand: [-r * 0.5, 0, 0] };
    },
    lean: (t) => ({ Head: [abs(sin(t * 10.5)) * 0.22, sin(t * 2.6) * 0.15, 0], Spine: [0.06, sin(t * 10.5) * 0.05, 0] }),
  },
  stretch: {
    seconds: 2.4, arms: true,
    face: (t) => ({ shut: 1, open: max(0, sin((t / 2.4) * PI)) * 0.75, brows: 0.6 }),
    hold: () => ({ LeftShoulder: [0, 0, 0.35], RightShoulder: [0, 0, -0.35], LeftArm: [0.25, 0, 2.5], RightArm: [0.25, 0, -2.5], LeftForeArm: [0, 0, 0.75], RightForeArm: [0, 0, -0.75] }),
    lean: (t) => ({ Spine: [-0.14, 0, sin(t * 1.9) * 0.1], Head: [-0.2, 0, 0] }),
  },
  shoes: {
    seconds: 1.9, mood: 'curious',
    lean: (t) => ({ Head: [0.42, -0.2, 0], Neck: [0.15, 0, 0], Spine: [0.1, 0, 0], RightUpLeg: [-0.42, 0, 0], RightLeg: [0.3, 0, 0], RightFoot: [-0.1, sin(t * 9) * 0.35, 0] }),
  },
  shrug: {
    seconds: 1.3, mood: 'curious', arms: true,
    hold: () => ({ LeftShoulder: [0, 0, 0.32], RightShoulder: [0, 0, -0.28], LeftArm: [0.05, 0, 0.3], RightArm: [0.05, 0, -0.26], LeftForeArm: [-1.35, 0, 0.8], RightForeArm: [-1.2, 0, -0.7], LeftHand: [0, 0, 0.35], RightHand: [0, 0, -0.35] }),
    lean: () => ({ Head: [0, 0, 0.18] }),
  },
  preen: {
    seconds: 1.8, mood: 'smug', arms: true,
    // Tugs at the front of the top and looks down at it.
    hold: (t) => ({ LeftArm: [-0.12, 0, 0.42], RightArm: [-0.12, 0, -0.42], LeftForeArm: [-1.75 + sin(t * 9) * 0.1, 0, -0.95], RightForeArm: [-1.75 + sin(t * 9) * 0.1, 0, 0.95] }),
    lean: (t) => ({ Head: [0.3, sin(t * 3.4) * 0.25, 0], Spine: [-0.05, sin(t * 3.4) * 0.1, 0] }),
  },
  peek: { seconds: 2.2, mood: 'curious', lean: (t) => ({ Head: [0, sin((t / 2.2) * PI * 2) * 0.7, 0], Spine: [0, sin((t / 2.2) * PI * 2) * 0.15, 0] }) },
  nod: { seconds: 0.8, mood: 'happy', lean: (t) => ({ Head: [max(0, sin(t * 15)) * 0.24, 0, 0] }) },
  wince: { seconds: 0.7, mood: 'wince', lean: () => ({ Head: [0.12, 0.2, 0.14], Spine2: [0, 0, 0] }) },
} satisfies Record<string, Move>;

export type Gesture = keyof typeof MOVES;
export const GESTURES = Object.keys(MOVES) as Gesture[];

export interface Life {
  /** Carry on in another body, mid-gesture and all: the character was rebuilt with new clothes. */
  wear: (rig: Rig) => void;
  /** The expression held between reactions. */
  mood: Mood;
  /** Small things to do when nothing has happened for a while. Empty = stay put. */
  fidgets: Gesture[];
  play: (g: Gesture) => void;
  /** Wear an expression for a moment. */
  flash: (mood: Mood, seconds?: number) => void;
  /**
   * Call every frame after posing the body. `look` is where to look, in radians off straight ahead (left and up are positive);
   * eyes go first and the head follows. `still` false (walking, busy) holds the fidgets back. `music` moves the head and chest in their own time.
   */
  step: (dt: number, o?: { look?: { yaw: number; pitch: number } | null; still?: boolean; music?: Music | null }) => void;
}

const q = new THREE.Quaternion();
const e = new THREE.Euler();
const BLINK = 0.16;

/** Everything that makes a posed character seem alive: blinks, darting eyes, moods, gestures and small habits. */
export function createLife(first: Rig, seed: string | number = 1): Life {
  let rig = first;
  const rand = rng(seed);
  const face: Face = { ...REST };
  const want: Face = { ...REST };
  const eyes = { x: 0, y: 0, toX: 0, toY: 0, next: 0 };
  const head = { yaw: 0, pitch: 0 };
  let blinkIn = 0.6 + rand() * 3;
  let blink = 1;
  let flash: { mood: Mood; left: number } | null = null;
  let move: { is: Move; t: number } | null = null;
  let quiet = 2.5 + rand() * 4;
  let last: Gesture | null = null;
  const feel = createBody(rng(`${seed} feel`));

  const life: Life = {
    mood: 'rest',
    fidgets: [],
    wear: (next) => void (rig = next),
    play(g) {
      // Already at it: starting over would jerk the arms.
      if (move?.is === MOVES[g]) return;
      move = { is: MOVES[g], t: 0 };
      quiet = 5 + rand() * 6;
    },
    flash(mood, seconds = 0.9) {
      flash = { mood, left: seconds };
    },
    step(rawDt, { look = null, still = true, music = null } = {}) {
      const dt = Math.min(rawDt, 0.1);

      if (!still) quiet = max(quiet, 3);
      else if (!move && life.fidgets.length && (quiet -= dt) <= 0) {
        const pick = life.fidgets.filter((g) => g !== last || life.fidgets.length === 1);
        life.play((last = pick[Math.floor(rand() * pick.length)]!));
      }

      let hop = 0;
      let expression: Partial<Face> = MOODS[flash?.mood ?? life.mood];
      if (move) {
        const { is } = move;
        const t = (move.t += dt);
        const w = THREE.MathUtils.smoothstep(t, 0, 0.18) * (1 - THREE.MathUtils.smoothstep(t, is.seconds - 0.28, is.seconds));
        const at = Math.min(t, is.seconds);
        for (const [bone, turn] of Object.entries(is.hold?.(at) ?? {}) as [BoneName, Turn][]) rig[bone].quaternion.slerp(q.setFromEuler(e.set(...turn)), w);
        for (const [bone, [x, y, z]] of Object.entries(is.lean?.(at) ?? {}) as [BoneName, Turn][]) {
          const r = rig[bone].rotation;
          r.set(r.x + x * w, r.y + y * w, r.z + z * w);
        }
        hop = (is.hop?.(at) ?? 0) * w;
        if (w > 0.3) expression = is.face?.(at) ?? (is.mood ? MOODS[is.mood] : expression);
        if (t >= is.seconds) move = null;
      }
      if (flash && (flash.left -= dt) <= 0) flash = null;
      if (hop) {
        rig.Hips.position.y += hop * rig.Hips.position.y;
        // Toes point as the feet leave the ground.
        rig.LeftFoot.rotation.x += hop * 3;
        rig.RightFoot.rotation.x += hop * 3;
      }

      feel(rig, dt, music);

      // Eyes land on something first, then the head turns after them.
      const yaw = THREE.MathUtils.clamp(look?.yaw ?? 0, -1.25, 1.25);
      const pitch = THREE.MathUtils.clamp(look?.pitch ?? 0, -0.6, 0.6);
      const follow = 1 - Math.exp(-dt * 6);
      head.yaw += (yaw * 0.8 - head.yaw) * follow;
      head.pitch += (pitch * 0.8 - head.pitch) * follow;
      rig.Neck.rotation.y += head.yaw * 0.35;
      rig.Head.rotation.y += head.yaw * 0.65;
      rig.Head.rotation.x -= head.pitch;
      if ((eyes.next -= dt) <= 0) {
        // Small darts; longer looks away only when there is nothing to look at.
        const range = look ? 0.12 : 0.55;
        Object.assign(eyes, { next: 0.5 + rand() * 1.9, toX: (rand() * 2 - 1) * range, toY: (rand() * 2 - 1) * range * 0.5 });
      }
      const dart = 1 - Math.exp(-dt * 40);
      eyes.x += (THREE.MathUtils.clamp(eyes.toX + (yaw - head.yaw) * 1.6, -1, 1) - eyes.x) * dart;
      eyes.y += (THREE.MathUtils.clamp(eyes.toY + (pitch - head.pitch) * 1.6, -1, 1) - eyes.y) * dart;

      Object.assign(want, REST, expression);
      const ease = 1 - Math.exp(-dt * 16);
      for (const k of Object.keys(face) as (keyof Face)[]) face[k] += (want[k] - face[k]) * ease;

      if ((blinkIn -= dt) <= 0) {
        blink = 0;
        // Now and then twice in a row.
        blinkIn = rand() < 0.18 ? 0.28 : 2 + rand() * 3.6;
      }
      blink = Math.min(1, blink + dt / BLINK);
      const shut = max(face.shut, sin(blink * PI));
      setFace(rig, { ...face, shut }, [eyes.x, eyes.y]);
    },
  };
  return life;
}
