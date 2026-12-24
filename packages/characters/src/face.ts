import * as THREE from 'three';
import type { Rig } from './rig';

/** How a face is held. Every value is an offset from the character's own resting face, so a deadpan drummer stays deadpan. */
export interface Face {
  /** Mouth corners: -1 down, 1 up. */
  smile: number;
  /** Mouth, 0 shut to 1 wide open. */
  open: number;
  /** Brows: -1 low, 1 raised. */
  brows: number;
  /** Inner ends of the brows: -1 drawn down (cross, concentrating), 1 lifted (worried). */
  worry: number;
  /** Lower lids push up, as in a real smile or a wince. */
  squint: number;
  /** Upper lids: 1 = shut. */
  shut: number;
  /** One brow higher than the other, -1 to 1. */
  skew: number;
}
export const REST: Face = { smile: 0, open: 0, brows: 0, worry: 0, squint: 0, shut: 0, skew: 0 };

export const MOODS = {
  rest: {},
  happy: { smile: 0.95, brows: 0.45, worry: 0.22, squint: 0.3 },
  thrilled: { smile: 1, open: 0.85, brows: 0.9, worry: 0.3, squint: 0.35 },
  focus: { brows: -0.45, worry: -0.55, squint: 0.2, smile: -0.1 },
  groove: { smile: 0.45, shut: 0.3, brows: 0.3 },
  wince: { smile: -0.7, brows: -0.5, worry: 0.6, squint: 0.75, shut: 0.25 },
  surprised: { open: 0.6, brows: 1, worry: 0.35 },
  smug: { smile: 0.55, skew: 0.8, squint: 0.35, brows: 0.1 },
  curious: { skew: -0.7, brows: 0.35, smile: 0.2 },
} satisfies Record<string, Partial<Face>>;
export type Mood = keyof typeof MOODS;

/**
 * Put a face on. `gaze` is where the eyes point, -1 to 1 across (the character's left is positive) and up.
 * Everything is set outright, so calls never add up.
 */
export function setFace(rig: Rig, f: Face, gaze: readonly [x: number, y: number] = [0, 0]) {
  const r = (rig.LeftEye.userData.rest.y - rig.LeftCheek.userData.rest.y) / 1.12;
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    const eye = rig[`${side}Eye`];
    eye.position.copy(eye.userData.rest as THREE.Vector3);
    const x = gaze[0] * r * 0.24;
    eye.position.x += x;
    eye.position.z -= sx * x * 0.245; // across the eye, which is turned outwards a little
    eye.position.y += gaze[1] * r * 0.2;
    // A folded lid is scaled to nothing rather than hidden: it shares the head's mesh.
    // Depth folds with it, back inside the eye, or its edge shows as a hairline across the face.
    const fold = (joint: THREE.Object3D, wide: number, amount: number) => joint.scale.set(wide, Math.max(1e-3, amount), Math.max(1e-3, Math.min(1, amount * 12)));
    fold(rig[`${side}Lid`], 1, Math.min(1, f.shut));
    // The lower lid is as wide as the eye is at the height it has reached.
    const up = Math.min(1, Math.max(0, f.squint) * 0.7);
    fold(rig[`${side}Cheek`], Math.max(1e-3, Math.sqrt(1 - (1 - up * 0.9) ** 2)), up);
    const brow = rig[`${side}Brow`];
    brow.position.copy(brow.userData.rest as THREE.Vector3);
    brow.position.y += (f.brows * 0.3 + f.skew * sx * 0.26 - f.shut * 0.1) * r;
    brow.rotation.z = -sx * f.worry * 0.32 + f.skew * 0.1;
    const mouth = rig[`Mouth${side}`];
    const rest = (mouth.userData.curve as number | undefined) ?? 0;
    mouth.rotation.z = sx * Math.abs(f.smile) * ((f.smile > 0 ? 0.72 : -0.6) - rest);
  }
  // The battle version has lips instead: one surface, from the character's own rest towards a full smile or frown.
  const own = rig.Head.userData as { mouth?: (curve: number, open: number) => void; deadpan?: number };
  const rest = own.deadpan ?? 0;
  own.mouth?.(rest + Math.abs(f.smile) * (Math.sign(f.smile) - rest), f.open);
  rig.Jaw.scale.set(0.62 + 0.38 * Math.max(0, f.smile), Math.max(1e-3, f.open), Math.max(1e-3, Math.min(1, f.open * 6)));
}
