import * as THREE from 'three';
import type { CharacterDef, Rendition } from '@bb/schema';
import { buildCharacter } from './index';
import { JOINTS } from './rig';

/**
 * A body for the people in the street (ADR-0018): a character built like the cast and the shopkeepers, then flattened into one
 * mesh that many people share, each in colours of their own.
 *
 * Colours come apart by building the character three times. Every colour the builders make is a blend of the character's own
 * colours and fixed ones (`mix`, small `shade`s, the facet noise), and blending works channel by channel. So with everything
 * black, a vertex keeps only its fixed part; with the skin pure red, the top green and the trousers blue, each channel says how much
 * of that colour the vertex took; and a third build does the hair in red. The shader puts any skin, top, trousers and hair back in.
 */
export interface CrowdBody {
  /**
   * `position`, `normal`, `color` (the fixed part, linear), `aW` (how much skin, top, trousers, hair), `aAccent` (how much of the
   * person's second colour, SECOND_COLOUR), `aLimb` (limb, and along a leg thigh, shin or foot, along an arm upper
   * arm or forearm and hand).
   */
  geometry: THREE.BufferGeometry;
  /** Where the arms turn (height and depth) and the legs (height), in the units asked for. */
  shoulder: [number, number];
  hip: number;
  /** Where the knees and ankles bend: height and depth. */
  knee: [number, number];
  ankle: [number, number];
  /** Where the elbows bend: height and depth. */
  elbow: [number, number];
  /** Each hand hanging, the middle of the eyes, and the top of the head, hair and hat included. */
  hands: { left: THREE.Vector3; right: THREE.Vector3 };
  eyes: THREE.Vector3;
  crown: number;
  /** From eye to eye, and the front of the face at the eyes. */
  eyeGap: number;
  face: number;
  /** Where a band goes round the head: its height, half width and half depth, and the middle of its depth. */
  band: { y: number; rx: number; rz: number; z: number };
  /** The top of the back (shoulder height) and how far back it is. */
  back: { y: number; z: number };
  /** The right shoulder joint. */
  arm: THREE.Vector3;
  height: number;
  triangles: number;
}

/** Which part of a person swings with what: the same numbers as the street people's shader. */
export const LIMBS = { none: 0, armL: 1, armR: 2, legL: 3, legR: 4 } as const;

/** Along a leg: 0 the thigh, 1 the shin, 2 the foot, so a knee and an ankle can bend. Along an arm: 0 the upper arm, 1 the forearm and hand, for the elbow. */
const segmentOf = (bone: string) => (/(Left|Right)(Leg|ForeArm|Hand)$/.test(bone) ? 1 : /(Left|Right)Foot$/.test(bone) ? 2 : 0);

const limbOf = (bone: string) =>
  /^Left(Shoulder|Arm|ForeArm|Hand)$/.test(bone) ? LIMBS.armL
    : /^Right(Shoulder|Arm|ForeArm|Hand)$/.test(bone) ? LIMBS.armR
      : /^Left(UpLeg|Leg|Foot)$/.test(bone) ? LIMBS.legL
        : /^Right(UpLeg|Leg|Foot)$/.test(bone) ? LIMBS.legR
          : LIMBS.none;

/**
 * In a crowd body's definition this colour stands for each person's second colour (their `thing` colour): a print, a raglan's sleeves, laces,
 * socks' stripes, headphones. Anything else keeps the colour it is given.
 */
export const SECOND_COLOUR = '#ff00ff';

/** The body in these colours: skin, top, trousers and hair, and `second` wherever the definition says SECOND_COLOUR. */
function paint(def: CharacterDef, skin: string, top: string, legs: string, hair: string, second: string): CharacterDef {
  const swap = <T extends object>(o: T): T =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === SECOND_COLOUR ? second : v])) as T;
  return {
    ...def,
    skin,
    face: { ...def.face, brows: hair },
    hair: { ...def.hair, color: hair },
    // A cap or a hat goes with the top.
    hat: { ...swap(def.hat), color: top },
    top: { ...swap(def.top), color: top },
    bottom: { ...swap(def.bottom), color: legs },
    socks: swap(def.socks),
    shoes: swap(def.shoes),
    accessories: def.accessories.map(swap),
  };
}

interface Baked {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  limb: Float32Array;
}

/** The posed character as one list of triangles, in character space. */
function bake(def: CharacterDef, rendition: Rendition): Baked & { rig: ReturnType<typeof buildCharacter>['rig'] } {
  const built = buildCharacter(def, rendition, 'idle');
  built.root.updateMatrixWorld(true);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const limb: number[] = [];
  const v = new THREE.Vector3();
  const tip = new THREE.Vector3();
  built.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const p = g.attributes.position!;
    const nn = g.attributes.normal!;
    const c = g.attributes.color!;
    const skinned = o instanceof THREE.SkinnedMesh;
    if (skinned) o.skeleton.update();
    const index = g.attributes.skinIndex;
    const weight = g.attributes.skinWeight;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, i);
      // The normal goes along as a point a step out from the surface, so it turns however the point is moved.
      tip.fromBufferAttribute(nn as THREE.BufferAttribute, i).multiplyScalar(1e-3).add(v);
      if (skinned) (o.applyBoneTransform(i, v), o.applyBoneTransform(i, tip));
      else (v.applyMatrix4(o.matrixWorld), tip.applyMatrix4(o.matrixWorld));
      pos.push(v.x, v.y, v.z);
      tip.sub(v).normalize();
      nor.push(tip.x, tip.y, tip.z);
      col.push(c.getX(i), c.getY(i), c.getZ(i));
      let best = 0;
      let bone = 0;
      if (index && weight) for (let j = 0; j < 4; j++) if (weight.getComponent(i, j) > best) ((best = weight.getComponent(i, j)), (bone = index.getComponent(i, j)));
      limb.push(limbOf(JOINTS[bone] ?? ''), segmentOf(JOINTS[bone] ?? ''));
    }
  });
  const rig = built.rig;
  built.dispose();
  return { position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col), limb: new Float32Array(limb), rig };
}

/** Build one body, in the battle (`hero`) or street (`map`) rendition. `scale` takes it to the units of whoever draws it. */
export function buildCrowdBody(def: CharacterDef, rendition: Rendition, scale = 1): CrowdBody {
  const [K, R] = ['#000000', '#ff0000'];
  const none = bake(paint(def, K, K, K, K, K), rendition);
  const firsts = bake(paint(def, R, '#00ff00', '#0000ff', K, K), rendition);
  const hair = bake(paint(def, K, K, K, R, K), rendition);
  const second = bake(paint(def, K, K, K, K, R), rendition);
  const n = none.position.length / 3;
  if (none.limb.length !== n * 2) throw new Error(`${def.id}: limbs and points differ`);
  if ([firsts, hair, second].some((b) => b.position.length !== none.position.length)) throw new Error(`${def.id}: builds differ`);
  const w = new Float32Array(n * 4);
  const accent = new Float32Array(n);
  const clamp = (x: number) => Math.min(1.2, Math.max(0, x));
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [none.color[i * 3]!, none.color[i * 3 + 1]!, none.color[i * 3 + 2]!];
    w[i * 4] = clamp(firsts.color[i * 3]! - r);
    w[i * 4 + 1] = clamp(firsts.color[i * 3 + 1]! - g);
    w[i * 4 + 2] = clamp(firsts.color[i * 3 + 2]! - b);
    w[i * 4 + 3] = clamp(hair.color[i * 3]! - r);
    accent[i] = clamp(second.color[i * 3]! - r);
  }
  const position = none.position.map((x) => x * scale);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(none.normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(none.color, 3));
  geometry.setAttribute('aW', new THREE.BufferAttribute(w, 4));
  geometry.setAttribute('aAccent', new THREE.BufferAttribute(accent, 1));
  geometry.setAttribute('aLimb', new THREE.BufferAttribute(none.limb, 2));
  geometry.computeBoundingBox();

  const rig = none.rig;
  const at = (name: (typeof JOINTS)[number]) => rig[name].getWorldPosition(new THREE.Vector3()).multiplyScalar(scale);
  const shoulder = at('LeftArm').add(at('RightArm')).multiplyScalar(0.5);
  const hipY = (at('LeftUpLeg').y + at('RightUpLeg').y) / 2;
  const knee = at('LeftLeg').add(at('RightLeg')).multiplyScalar(0.5);
  const ankle = at('LeftFoot').add(at('RightFoot')).multiplyScalar(0.5);
  const elbow = at('LeftForeArm').add(at('RightForeArm')).multiplyScalar(0.5);
  // A hand: past the wrist by a little.
  const hand = (side: 'Left' | 'Right') => {
    const wrist = at(`${side}Hand`);
    const elbow = at(`${side}ForeArm`);
    return wrist.clone().add(wrist.clone().sub(elbow).setLength(0.05 * scale));
  };
  const eyes = at('LeftEye').add(at('RightEye')).multiplyScalar(0.5);
  // Measured off the mesh itself: the crown, the face, the head where a band goes round it, the back of the chest.
  const chestLow = hipY + (shoulder.y - hipY) * 0.5;
  let crown = 0;
  let front = -Infinity;
  let back = Infinity;
  for (let i = 0; i < n; i++) {
    const [y, z] = [position[i * 3 + 1]!, position[i * 3 + 2]!];
    crown = Math.max(crown, y);
    if (Math.abs(y - eyes.y) < 0.03 * scale) front = Math.max(front, z);
    if (none.limb[i * 2] === LIMBS.none && y > chestLow && y < shoulder.y) back = Math.min(back, z);
  }
  const bandY = eyes.y + (crown - eyes.y) * 0.32;
  let rx = 0;
  let near = Infinity;
  let far = -Infinity;
  for (let i = 0; i < n; i++) {
    if (Math.abs(position[i * 3 + 1]! - bandY) > 0.025 * scale) continue;
    rx = Math.max(rx, Math.abs(position[i * 3]! - eyes.x));
    near = Math.min(near, position[i * 3 + 2]!);
    far = Math.max(far, position[i * 3 + 2]!);
  }
  return {
    geometry,
    shoulder: [shoulder.y, shoulder.z],
    hip: hipY,
    knee: [knee.y, knee.z],
    ankle: [ankle.y, ankle.z],
    elbow: [elbow.y, elbow.z],
    hands: { left: hand('Left'), right: hand('Right') },
    eyes,
    crown,
    eyeGap: Math.abs(at('LeftEye').x - at('RightEye').x),
    face: front,
    band: { y: bandY, rx, rz: (far - near) / 2, z: (far + near) / 2 },
    back: { y: shoulder.y, z: back },
    arm: at('RightArm'),
    height: crown,
    triangles: n / 3,
  };
}
