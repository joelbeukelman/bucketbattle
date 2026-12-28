import type { CrowdBody } from '@bb/characters';
import type { CharacterDef, Rendition } from '@bb/schema';

/** What is asked of the worker. */
export interface BodyJob {
  key: string;
  def: CharacterDef;
  rendition: Rendition;
  scale: number;
}

type V3 = [number, number, number];
/** A built body as plain arrays and numbers, to cross from the worker. */
export interface PackedBody {
  position: Float32Array;
  normal: Float32Array;
  base: Float32Array;
  w: Float32Array;
  accent: Float32Array;
  limb: Float32Array;
  shoulder: [number, number];
  hip: number;
  knee: [number, number];
  ankle: [number, number];
  elbow: [number, number];
  hand: V3;
  arm: V3;
  eyes: V3;
  eyeGap: number;
  face: number;
  band: { y: number; rx: number; rz: number; z: number };
  back: { y: number; z: number };
  crown: number;
}

export function packBody(b: CrowdBody): PackedBody {
  const g = b.geometry;
  const arr = (name: string) => g.attributes[name]!.array as Float32Array;
  const out: PackedBody = {
    position: arr('position'),
    normal: arr('normal'),
    base: arr('color'),
    w: arr('aW'),
    accent: arr('aAccent'),
    limb: arr('aLimb'),
    shoulder: b.shoulder,
    hip: b.hip,
    knee: b.knee,
    ankle: b.ankle,
    elbow: b.elbow,
    hand: b.hands.right.toArray() as V3,
    arm: b.arm.toArray() as V3,
    eyes: b.eyes.toArray() as V3,
    eyeGap: b.eyeGap,
    face: b.face,
    band: b.band,
    back: b.back,
    crown: b.crown,
  };
  return out;
}
