import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExtraDef } from '@bb/schema';
import { applyCity } from './city-material';

/**
 * Onlookers: hard-faceted little people (C7), all in one draw. One mesh holds a body and every hairstyle; the vertex shader gives each
 * instance its colours, hides the hair it doesn't have, and swings its arms and legs. About 330 triangles each in a battle,
 * half that on the street, where they are 40 pixels tall.
 */
const SKIN = 0;
const TOP = 1;
const LEGS = 2;
const HAIR = 3;
const SHOES = 4;
const EYES = 5;
/** Something held, pushed or worn: in the person's own `thing` colour (extras, ADR-0017). */
const THING = 6;
/** Which part a vertex swings with. */
const LIMB = { none: 0, armL: 1, armR: 2, legL: 3, legR: 4 };
export const STYLES = 4;
/** What a person can have in hand or in front of them; one at a time. 0 is nothing. */
export const ITEMS = { none: 0, phone: 1, cup: 2, bag: 3, ball: 4, book: 5, cane: 6, balloon: 7, skateboard: 8, stroller: 9 } as const;
export type Item = keyof typeof ITEMS;
/** How high a skateboard lifts its rider, in their own metres. */
export const BOARD = 0.13;
/** Things worn, as bits: any number at once. */
export const WEARS = { backpack: 1, glasses: 2, headband: 4 } as const;

const SKINS = ['#f1c8a4', '#dfa47c', '#b57c55', '#8a573a', '#5d3a24'];
const HAIRS = ['#15110f', '#2b1a14', '#4a2c1a', '#a8642c', '#d8a552', '#8c8c92'];
const CLOTHES = ['#e5573f', '#f6b91f', '#2fc6b8', '#7a55c7', '#fb7a1e', '#e94fb0', '#2f7fd1', '#8bbf3f', '#f4efe2'];
const TROUSERS = ['#26272c', '#35426e', '#5a5d66', '#8a5a34', '#4a5233'];

function personGeometry(near: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  /** `item` and `wear`: the part only shows on someone who has that thing (ITEMS) or wears that (WEARS). */
  const add = (g: THREE.BufferGeometry, slot: number, limb = LIMB.none, style = 0, item = 0, wear = 0) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute('uv');
    const n = flat.attributes.position!.count;
    flat.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [slot, limb, style]).flat()), 3));
    flat.setAttribute('aKit', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [item, wear]).flat()), 2));
    parts.push(flat);
  };
  /** Box standing on `y`, its top `taper` times as wide. Undersides are never seen. */
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, taper = 1) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper);
    const idx = Array.from(g.index!.array);
    g.setIndex([...idx.slice(0, 18), ...idx.slice(24)]);
    g.clearGroups();
    return g.translate(x, y + h / 2, z);
  };
  /** Rings of `seg` corners, each [height, half width, half depth, forward]: the same lofted look as the cast. */
  const loft = (rings: [number, number, number, number?][], seg: number, x = 0, turn = Math.PI / seg) => {
    const at = ([y, w, d, z = 0]: [number, number, number, number?], i: number) => {
      const t = turn + (i / seg) * Math.PI * 2;
      return [x + Math.sin(t) * w, y, z + Math.cos(t) * d];
    };
    const v: number[] = [];
    for (let r = 0; r + 1 < rings.length; r++)
      for (let i = 0; i < seg; i++) {
        const [p, q, u, w] = [at(rings[r]!, i), at(rings[r]!, i + 1), at(rings[r + 1]!, i + 1), at(rings[r + 1]!, i)];
        v.push(...p, ...q, ...u, ...p, ...u, ...w);
      }
    const top = rings.at(-1)!;
    for (let i = 1; i + 1 < seg; i++) v.push(...at(top, 0), ...at(top, i), ...at(top, i + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
    g.computeVertexNormals();
    return g;
  };
  if (near) {
    for (const s of [1, -1]) {
      const [leg, arm] = s > 0 ? [LIMB.legL, LIMB.armL] : [LIMB.legR, LIMB.armR];
      add(loft([[0.08, 0.075, 0.08], [0.66, 0.115, 0.125]], 5, s * 0.105), LEGS, leg);
      add(box(0.16, 0.1, 0.3, s * 0.105, 0, 0.05, 0.8), SHOES, leg);
      add(loft([[0.78, 0.055, 0.06], [1.08, 0.085, 0.085], [1.15, 0.05, 0.06]], 5, s * 0.275), TOP, arm);
      add(loft([[0.6, 0.05, 0.06], [0.66, 0.062, 0.07], [0.79, 0.045, 0.05]], 5, s * 0.28), SKIN, arm);
      add(new THREE.CircleGeometry(0.036, 6).scale(1, 1.35, 1).rotateY(s * 0.42).translate(s * 0.082, 1.4, 0.2), EYES);
      add(new THREE.PlaneGeometry(0.085, 0.02).rotateZ(s * -0.12).rotateY(s * 0.42).translate(s * 0.086, 1.475, 0.2), HAIR);
    }
    add(loft([[0.6, 0.185, 0.14], [0.8, 0.18, 0.14], [1.08, 0.235, 0.155], [1.17, 0.13, 0.1]], 8), TOP);
    add(loft([[1.12, 0.07, 0.07], [1.2, 0.075, 0.075]], 5), SKIN);
    add(loft([[1.19, 0.095, 0.11, 0.03], [1.27, 0.175, 0.18, 0.01], [1.42, 0.205, 0.2], [1.56, 0.18, 0.18]], 8), SKIN);
    add(loft([[1.36, 0.215, 0.13, -0.09], [1.52, 0.222, 0.215, -0.012], [1.62, 0.19, 0.19, -0.015], [1.68, 0.09, 0.1, -0.02]], 8), HAIR);
    add(loft([[1.06, 0.15, 0.06, -0.15], [1.26, 0.215, 0.11, -0.1], [1.48, 0.21, 0.12, -0.09]], 7), HAIR, LIMB.none, 1);
    add(new THREE.IcosahedronGeometry(0.31, 1).scale(1, 0.82, 1).translate(0, 1.63, -0.07), HAIR, LIMB.none, 2);
    add(box(0.34, 0.035, 0.24, 0, 1.51, 0.25, 0.85), HAIR, LIMB.none, 3);
  } else {
    for (const s of [1, -1]) {
      const [leg, arm] = s > 0 ? [LIMB.legL, LIMB.armL] : [LIMB.legR, LIMB.armR];
      add(loft([[0.08, 0.085, 0.09], [0.66, 0.125, 0.13]], 4, s * 0.105), LEGS, leg);
      add(box(0.16, 0.1, 0.3, s * 0.105, 0, 0.05, 0.8), SHOES, leg);
      add(loft([[0.78, 0.065, 0.07], [1.13, 0.085, 0.09]], 4, s * 0.275), TOP, arm);
      add(loft([[0.6, 0.06, 0.07], [0.78, 0.055, 0.06]], 4, s * 0.28), SKIN, arm);
      add(new THREE.PlaneGeometry(0.06, 0.085).rotateY(s * 0.42).translate(s * 0.082, 1.4, 0.2), EYES);
    }
    add(loft([[0.6, 0.19, 0.145], [1.08, 0.235, 0.155], [1.17, 0.13, 0.1]], 6), TOP);
    add(loft([[1.19, 0.12, 0.13, 0.02], [1.3, 0.2, 0.2], [1.56, 0.185, 0.185]], 6), SKIN);
    add(loft([[1.4, 0.222, 0.19, -0.05], [1.62, 0.2, 0.2, -0.015]], 6), HAIR);
    add(loft([[1.06, 0.15, 0.06, -0.15], [1.48, 0.21, 0.12, -0.09]], 5), HAIR, LIMB.none, 1);
    add(new THREE.IcosahedronGeometry(0.33, 0).scale(1, 0.85, 1).translate(0, 1.62, -0.07), HAIR, LIMB.none, 2);
    add(box(0.34, 0.035, 0.24, 0, 1.51, 0.25, 0.85), HAIR, LIMB.none, 3);
  }
  things(add, box, loft, near);
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

type Add = (g: THREE.BufferGeometry, slot: number, limb?: number, style?: number, item?: number, wear?: number) => void;
type Box = (w: number, h: number, d: number, x: number, y: number, z: number, taper?: number) => THREE.BufferGeometry;
type Loft = (rings: [number, number, number, number?][], seg: number, x?: number, turn?: number) => THREE.BufferGeometry;
/**
 * Everything a person can carry or wear (ADR-0017), drawn where the right hand is with the arm hanging down (x -0.28, y 0.6), so it
 * swings with that arm. A pushchair and a skateboard go with the body instead.
 */
function things(add: Add, box: Box, loft: Loft, near: boolean) {
  const R = LIMB.armR;
  const seg = near ? 6 : 4;
  const hand = (g: THREE.BufferGeometry, item: number, slot = THING) => add(g, slot, R, 0, item);
  hand(box(0.06, 0.1, 0.014, -0.28, 0.53, 0.07), ITEMS.phone);
  hand(box(0.045, 0.08, 0.004, -0.28, 0.54, 0.079), ITEMS.phone, EYES);
  hand(loft([[0.52, 0.03, 0.03, 0.07], [0.63, 0.038, 0.038, 0.07]], seg, -0.29), ITEMS.cup);
  hand(box(0.2, 0.24, 0.1, -0.31, 0.28, 0.02, 0.92), ITEMS.bag);
  hand(box(0.012, 0.08, 0.012, -0.36, 0.52, 0.02), ITEMS.bag, EYES);
  hand(box(0.012, 0.08, 0.012, -0.26, 0.52, 0.02), ITEMS.bag, EYES);
  hand(new THREE.IcosahedronGeometry(0.11, near ? 1 : 0).translate(-0.3, 0.5, 0.13), ITEMS.ball);
  hand(box(0.15, 0.21, 0.035, -0.27, 0.5, 0.09), ITEMS.book);
  hand(box(0.025, 0.6, 0.025, -0.3, 0, 0.06), ITEMS.cane);
  hand(box(0.025, 0.025, 0.11, -0.3, 0.6, 0.03), ITEMS.cane);
  hand(box(0.006, 1.05, 0.006, -0.3, 0.6, 0.02), ITEMS.balloon, EYES);
  hand(new THREE.IcosahedronGeometry(0.17, near ? 1 : 0).scale(1, 1.18, 1).translate(-0.3, 1.82, 0.02), ITEMS.balloon);
  // Under the feet: deck and wheels.
  // Below the feet: whoever rides one is lifted by BOARD.
  add(box(0.22, 0.03, 0.78, 0, -0.08, 0.04), THING, LIMB.none, 0, ITEMS.skateboard);
  for (const [x, z] of [[0.07, 0.3], [-0.07, 0.3], [0.07, -0.22], [-0.07, -0.22]]) add(box(0.04, 0.05, 0.05, x!, -BOARD, z!), EYES, LIMB.none, 0, ITEMS.skateboard);
  // A pushchair ahead of them, its handle where both hands are with the arms held out.
  add(box(0.36, 0.3, 0.42, 0, 0.26, 0.86, 0.95), THING, LIMB.none, 0, ITEMS.stroller);
  add(box(0.38, 0.26, 0.3, 0, 0.56, 0.95, 0.7), THING, LIMB.none, 0, ITEMS.stroller);
  add(box(0.4, 0.03, 0.03, 0, 0.9, 0.48), EYES, LIMB.none, 0, ITEMS.stroller);
  for (const x of [0.17, -0.17]) {
    // From the handle down to the back of the seat.
    add(box(0.025, 0.56, 0.025, 0, -0.28, 0).rotateX(-0.42).translate(x, 0.65, 0.6), EYES, LIMB.none, 0, ITEMS.stroller);
    for (const z of [0.68, 1.04]) add(box(0.04, 0.14, 0.14, x, 0, z), EYES, LIMB.none, 0, ITEMS.stroller);
  }
  // Worn.
  add(box(0.3, 0.34, 0.14, 0, 0.76, -0.21, 0.9), THING, LIMB.none, 0, 0, WEARS.backpack);
  add(box(0.3, 0.035, 0.02, 0, 1.4, 0.215), EYES, LIMB.none, 0, 0, WEARS.glasses);
  add(loft([[1.45, 0.218, 0.208, -0.005], [1.5, 0.216, 0.206, -0.008]], seg + 2), THING, LIMB.none, 0, 0, WEARS.headband);
}

const material = () => {
  const m = applyCity(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, side: THREE.FrontSide }));
  const city = m.onBeforeCompile;
  m.onBeforeCompile = (shader, gl) => {
    city(shader, gl);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aPart;
        attribute vec2 aKit;
        /** What they have (ITEMS), what they wear (WEARS bits), how big the head is for their size, how far they stoop. */
        attribute vec4 aGear;
        attribute vec3 aThing;
        attribute vec3 aSkin;
        attribute vec3 aTop;
        attribute vec3 aLegs;
        attribute vec3 aHair;
        /** Left arm, right arm, legs, hairstyle. */
        attribute vec4 aMove;
        varying vec3 vTint;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float slot = aPart.x;
          vTint = slot < 0.5 ? aSkin : slot < 1.5 ? aTop : slot < 2.5 ? aLegs : slot < 3.5 ? aHair : slot < 4.5 ? vec3(0.75, 0.72, 0.66) : slot < 5.5 ? vec3(0.012) : aThing;
          if (aPart.z > 0.5 && abs(aPart.z - aMove.w) > 0.5) transformed = vec3(0.0, 1.3, 0.0);
          // Things they don't have fold away inside the body.
          if (aKit.x > 0.5 && abs(aKit.x - aGear.x) > 0.5) transformed = vec3(0.0, 1.0, 0.0);
          if (aKit.y > 0.5 && mod(floor(aGear.y / aKit.y), 2.0) < 0.5) transformed = vec3(0.0, 1.0, 0.0);
          // A child's head is big for their size.
          if (aKit.x < 0.5 && aPart.y < 0.5 && transformed.y > 1.15) transformed = vec3(0.0, 1.17, 0.0) + (transformed - vec3(0.0, 1.17, 0.0)) * aGear.z;
          float limb = aPart.y;
          if (limb > 0.5) {
            float a = limb < 1.5 ? aMove.x : limb < 2.5 ? aMove.y : limb < 3.5 ? aMove.z : -aMove.z;
            float pivot = limb < 2.5 ? 1.1 : 0.64;
            float y = transformed.y - pivot;
            float z = transformed.z;
            transformed.y = pivot + y * cos(a) - z * sin(a);
            transformed.z = y * sin(a) + z * cos(a);
            // Raised arms open out a little.
            if (limb < 2.5) transformed.x += sign(transformed.x) * max(0.0, -cos(a)) * 0.16;
          }
          // An elder's shoulders come forward a little, from the hips.
          if (aGear.w > 0.0 && transformed.y > 0.64 && (limb < 2.5 || limb > 4.5)) {
            float y = transformed.y - 0.64;
            float z = transformed.z;
            transformed.y = 0.64 + y * cos(aGear.w) - z * sin(aGear.w);
            transformed.z = y * sin(aGear.w) + z * cos(aGear.w);
          }
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vTint;')
      // A little light of their own, so faces read in the shade (F2).
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * 0.22;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'bb-people';
  return m;
};

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e3 = new THREE.Euler();
const p3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const c = new THREE.Color();

/** How one person looks for as long as they are about. */
export interface Look {
  skin: string;
  top: string;
  legs: string;
  hair: string;
  style: number;
  /** Against an average grown-up. */
  size: number;
  /** In hand or in front of them. */
  item?: Item;
  /** WEARS bits. */
  wear?: number;
  /** The colour of what they carry and wear. */
  thing?: string;
  /** Head against body: a child's is bigger. */
  head?: number;
  /** Radians forward from the hips. */
  stoop?: number;
  /** What they are doing (extras.json); plain onlookers have none. */
  activity?: ExtraDef['activity'];
}
export function lookOfPerson(seed: number): Look {
  const r = (n: number) => {
    const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const pick = <T,>(all: T[], n: number) => all[Math.floor(r(n) * all.length)]!;
  return { skin: pick(SKINS, 1), top: pick(CLOTHES, 2), legs: pick(TROUSERS, 3), hair: pick(HAIRS, 4), style: Math.floor(r(5) * STYLES), size: 0.84 + r(6) * 0.24 };
}
/** Everybody's colours, for the extras that don't bring their own. */
export const PALETTE = { skins: SKINS, hairs: HAIRS, clothes: CLOTHES, trousers: TROUSERS };

export interface Stance {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** 0 hides them. */
  scale: number;
  armL: number;
  armR: number;
  legs: number;
  look: Look;
}

/** The mesh and its instance data. `begin`, `add` for each person in view, `end`. */
export class People {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly at: Record<'aSkin' | 'aTop' | 'aLegs' | 'aHair' | 'aMove' | 'aGear' | 'aThing', THREE.InstancedBufferAttribute>;

  constructor(private readonly most: number, near: boolean) {
    const g = personGeometry(near);
    const attribute = (size: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.at = { aSkin: attribute(3), aTop: attribute(3), aLegs: attribute(3), aHair: attribute(3), aMove: attribute(4), aGear: attribute(4), aThing: attribute(3) };
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    this.mesh = new THREE.InstancedMesh(g, material(), most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.count = 0;
  }
  begin() {
    this.n = 0;
  }
  add({ x, y, z, heading, scale, armL, armR, legs, look }: Stance) {
    if (this.n >= this.most || scale <= 0.01) return;
    const i = this.n++;
    this.mesh.setMatrixAt(i, m4.compose(p3.set(x, y, z), q.setFromEuler(e3.set(0, heading, 0)), s3.setScalar(scale * look.size)));
    const paint = (a: THREE.InstancedBufferAttribute, color: string) => {
      c.set(color);
      a.setXYZ(i, c.r, c.g, c.b);
    };
    paint(this.at.aSkin, look.skin);
    paint(this.at.aTop, look.top);
    paint(this.at.aLegs, look.legs);
    // A cap is as bright as a shirt.
    paint(this.at.aHair, look.style === 3 ? look.top : look.hair);
    this.at.aMove.setXYZW(i, armL, armR, legs, look.style);
    paint(this.at.aThing, look.thing ?? look.top);
    this.at.aGear.setXYZW(i, ITEMS[look.item ?? 'none'], look.wear ?? 0, look.head ?? 1, look.stoop ?? 0);
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    // Not `mesh.dispose()`: React Three Fiber blanks that on objects it doesn't own.
    THREE.InstancedMesh.prototype.dispose.call(this.mesh);
  }
}
