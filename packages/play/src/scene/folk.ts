import * as THREE from 'three';
import type { Rendition } from '@bb/schema';
import { BODIES } from './bodies';
import { applyCity } from './city-material';
import type { BodyJob, PackedBody } from './folk-pack';
import { box, EYES, LIMB, loft, THING, things, type Anchor } from './people-parts';

/**
 * Street people close up (ADR-0018): bodies built like the shopkeepers, one instanced mesh for each body that is in use, each person
 * in their own colours. `hero` is the battle build (about 7,000 triangles), `map` the street build the drummers have (about 1,400).
 * Bodies are built in a worker the first time someone needs one; until then that person is drawn the simple way (people.ts).
 */
export type Tier = Extract<Rendition, 'hero' | 'map'>;
/** From each build to the units the street people are drawn in, where a grown-up stands about 1.7 tall. */
const SCALE: Record<Tier, number> = { hero: 1, map: 2 / 1.32 };

// ---------------------------------------------------------------------------------------------------------------- building, once

const built = new Map<string, PackedBody | 'waiting' | 'failed'>();
const queue: BodyJob[] = [];
let worker: Worker | null | undefined;
let busy = false;

function next() {
  if (busy || !worker) return;
  // The street build first: it is quick, and it is what most people need.
  queue.sort((a, b) => (a.rendition === b.rendition ? 0 : a.rendition === 'map' ? -1 : 1));
  const job = queue.shift();
  if (!job) return;
  busy = true;
  worker.postMessage(job);
}

function start() {
  if (worker !== undefined) return worker;
  if (typeof Worker === 'undefined') return (worker = null);
  try {
    worker = new Worker(new URL('./folk-worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return (worker = null);
  }
  worker.onmessage = (e: MessageEvent<{ key: string; body?: PackedBody; error?: string }>) => {
    const { key, body, error } = e.data;
    if (error) console.warn(`street body ${key}: ${error}`);
    built.set(key, body ?? 'failed');
    busy = false;
    next();
  };
  worker.onerror = () => {
    // No bodies at all: everyone stays simple.
    for (const k of built.keys()) if (built.get(k) === 'waiting') built.set(k, 'failed');
    queue.length = 0;
    worker = null;
  };
  return worker;
}

/** The body if it is built; otherwise asks for it and returns null. */
function bodyOf(body: number, tier: Tier): PackedBody | null {
  const key = `${tier}:${body}`;
  const have = built.get(key);
  if (have && typeof have === 'object') return have;
  if (have || !BODIES[body] || !start()) return null;
  built.set(key, 'waiting');
  queue.push({ key, def: BODIES[body]!.character, rendition: tier, scale: SCALE[tier] });
  next();
  return null;
}

// ---------------------------------------------------------------------------------------------------------------- the mesh

/** Where the simple body's right hand is with the arm hanging (people-parts.ts). */
const HAND: [number, number, number] = [-0.28, 0.6, 0.02];
/** How far forward the arms reach to push a pushchair (armsFor in extras.ts). */
const PUSH = 1.12;

/** The body's triangles, then everything it can carry or wear, moved to where its hands, back and head are. */
function assemble(b: PackedBody): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const base: number[] = [];
  const w: number[] = [];
  const limb: number[] = [];
  const [sy, sz] = b.shoulder;
  const reach = Math.hypot(b.hand[0] - b.arm[0], b.hand[1] - b.arm[1], b.hand[2] - b.arm[2]);
  const moves: Record<Anchor, [number, number, number]> = {
    hand: [b.hand[0] - HAND[0], b.hand[1] - HAND[1], b.hand[2] - HAND[2]],
    board: [0, 0, 0],
    stroller: [0, sy - reach * Math.cos(PUSH) - 0.9, sz + reach * Math.sin(PUSH) - 0.48],
    back: [0, b.back.y - 1.1, b.back.z - 0.07 + 0.21],
    eyes: [0, 0, 0],
    band: [0, 0, 0],
  };
  /** `fore`: it goes with the forearm, as what is held in a hand does, so it turns at the elbow too. */
  const put = (g: THREE.BufferGeometry, slot: number, part: number, item: number, wear: number, move: [number, number, number] = [0, 0, 0], fore = false) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (!flat.attributes.normal) flat.computeVertexNormals();
    const p = flat.attributes.position!;
    const nn = flat.attributes.normal!;
    const dark = slot === EYES ? 0.012 : 0;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) + move[0], p.getY(i) + move[1], p.getZ(i) + move[2]);
      nor.push(nn.getX(i), nn.getY(i), nn.getZ(i));
      base.push(dark, dark, dark, slot === THING ? 1 : 0);
      w.push(0, 0, 0, 0);
      limb.push(part, item, wear, fore ? 1 : 0);
    }
    if (flat !== g) flat.dispose();
    g.dispose();
  };
  things((g, slot, part = LIMB.none, _style, item = 0, wear = 0, anchor) => {
    if (anchor === 'eyes' || anchor === 'band') return g.dispose();
    put(g, slot, part, item, wear, anchor && moves[anchor], anchor === 'hand');
  }, true);
  // Glasses and a headband made to fit this head.
  const { eyes, eyeGap, band } = b;
  const lens = eyeGap * 0.3;
  const front = Math.max(eyes[2] + 0.03, (eyes[2] + b.face) / 2 + 0.012);
  for (const s of [-1, 1]) put(new THREE.TorusGeometry(lens, 0.0055, 3, 10).translate(eyes[0] + (s * eyeGap) / 2, eyes[1], front), EYES, LIMB.none, 0, 2);
  put(box(Math.max(0.01, eyeGap - lens * 2), 0.008, 0.008, eyes[0], eyes[1] + lens * 0.3, front), EYES, LIMB.none, 0, 2);
  put(loft([[band.y - 0.024, band.rx * 1.05 + 0.008, band.rz * 1.05 + 0.008, band.z], [band.y + 0.024, band.rx * 1.04 + 0.008, band.rz * 1.04 + 0.008, band.z]], 10, eyes[0]), THING, LIMB.none, 0, 4);
  // The body.
  const n = b.position.length / 3;
  const all = n + pos.length / 3;
  const P = new Float32Array(all * 3);
  const N = new Float32Array(all * 3);
  N.set(b.normal);
  N.set(nor, n * 3);
  const B = new Float32Array(all * 4);
  const W = new Float32Array(all * 4);
  const L = new Float32Array(all * 4);
  P.set(b.position);
  W.set(b.w);
  for (let i = 0; i < n; i++) {
    // The fourth is how much of the person's second colour the body takes, as a thing takes its colour.
    B.set([b.base[i * 3]!, b.base[i * 3 + 1]!, b.base[i * 3 + 2]!, b.accent[i]!], i * 4);
    L[i * 4] = b.limb[i * 2]!;
    L[i * 4 + 3] = b.limb[i * 2 + 1]!;
  }
  P.set(pos, n * 3);
  B.set(base, n * 4);
  W.set(w, n * 4);
  L.set(limb, n * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('aBase', new THREE.BufferAttribute(B, 4));
  g.setAttribute('aW', new THREE.BufferAttribute(W, 4));
  g.setAttribute('aLimb', new THREE.BufferAttribute(L, 4));
  return g;
}

/**
 * Arms swing from the shoulders and bend at the elbows, legs from the hips with a bend at the knee; things not had fold away; an elder
 * stoops, a runner leans into it. Normals turn with them.
 *
 * Packed in with other things, to stay inside WebGL's 16 attributes: the left elbow's bend is the fraction of `aSkin.w` (the whole part is
 * the worn things), the right elbow's the fraction of `aTop.w` (the whole part is the thing held), each up to ELBOW_PACK for ELBOW_MOST
 * radians. A lean below 0 in `aMove.w` is a runner's: they lean forward that far and their knees come up.
 */
export const ELBOW_PACK = 0.45;
export const ELBOW_MOST = 1.9;
export const FOLK_MOVE = `
  {
    // Things they don't have fold away inside the body.
    if (aLimb.y > 0.5 && abs(aLimb.y - floor(aTop.w + 0.001)) > 0.5) transformed = vec3(0.0, uPivot.z, 0.0);
    if (aLimb.z > 0.5 && mod(floor(aSkin.w / aLimb.z), 2.0) < 0.5) transformed = vec3(0.0, uPivot.z, 0.0);
    float limb = aLimb.x;
    float part = aLimb.w;
    float run = aMove.w < 0.0 ? 1.0 : 0.0;
    if (limb > 2.5) {
      // A leg: the thigh swings from the hip, the knee bends as the leg trails behind, and the foot stays near flat. Running, the knee
      // drives forward and the heel kicks up behind.
      float a = (limb < 3.5 ? aMove.z : -aMove.z) * 0.8;
      a = a < 0.0 ? a * (1.0 + run * 0.3) : a;
      float knee = run > 0.5 ? 0.25 + max(0.0, a) * 1.6 + max(0.0, -a) * 0.9 : 0.05 + max(0.0, a) * 1.7;
      if (part > 1.5) { transformed = turn(transformed, uLeg.zw, -(a + knee) * 0.75); objectNormal = turnN(objectNormal, -(a + knee) * 0.75); }
      if (part > 0.5) { transformed = turn(transformed, uLeg.xy, knee); objectNormal = turnN(objectNormal, knee); }
      transformed = turn(transformed, vec2(uPivot.z, 0.0), a);
      objectNormal = turnN(objectNormal, a);
    } else if (limb > 0.5) {
      float a = limb < 1.5 ? aMove.x : aMove.y;
      float bend = (limb < 1.5 ? fract(aSkin.w) : fract(aTop.w + 0.001) - 0.001) * ${(ELBOW_MOST / ELBOW_PACK).toFixed(4)};
      // The forearm and the hand come forward and up from the elbow, before the whole arm swings.
      if (part > 0.5) { transformed = turn(transformed, uElbow, -bend); objectNormal = turnN(objectNormal, -bend); }
      transformed = turn(transformed, uPivot.xy, a);
      objectNormal = turnN(objectNormal, a);
      // Raised arms open out a little.
      transformed.x += sign(transformed.x) * max(0.0, -cos(a)) * 0.14;
    }
    float lean = abs(aMove.w);
    if (lean > 0.0 && transformed.y > uPivot.z && (limb < 2.5 || limb > 4.5)) {
      float y = transformed.y - uPivot.z;
      float z = transformed.z;
      transformed.y = uPivot.z + y * cos(lean) - z * sin(lean);
      transformed.z = y * sin(lean) + z * cos(lean);
      objectNormal = turnN(objectNormal, lean);
    }
  }`;

function material(pivot: THREE.Vector3, leg: THREE.Vector4, elbow: THREE.Vector2) {
  const m = applyCity(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.FrontSide }));
  const city = m.onBeforeCompile;
  const uPivot = { value: pivot };
  const uLeg = { value: leg };
  const uElbow = { value: elbow };
  m.onBeforeCompile = (shader, gl) => {
    city(shader, gl);
    shader.uniforms.uPivot = uPivot;
    shader.uniforms.uLeg = uLeg;
    shader.uniforms.uElbow = uElbow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        /** The vertex's fixed colour, and how much of the thing colour it takes. */
        attribute vec4 aBase;
        /** How much skin, top, trousers and hair. */
        attribute vec4 aW;
        /** Limb, which thing (ITEMS), which worn things (WEARS bits). */
        attribute vec4 aLimb;
        /** Each person: skin and what they wear (WEARS bits, and the left elbow's bend), top and what they have (ITEMS, and the right elbow's), trousers, hair, second colour. */
        attribute vec4 aSkin;
        attribute vec4 aTop;
        attribute vec3 aLegs;
        attribute vec3 aHair;
        attribute vec3 aThing;
        /** Left arm, right arm, legs, stoop (below 0: a runner's lean). */
        attribute vec4 aMove;
        /** Shoulder height and depth, hip height. */
        uniform vec3 uPivot;
        /** Knee height and depth, ankle height and depth. */
        uniform vec4 uLeg;
        /** Elbow height and depth. */
        uniform vec2 uElbow;
        /** Turn a point about a pivot at (height, depth), forward and up negative. */
        vec3 turn(vec3 p, vec2 at, float a) {
          float y = p.y - at.x;
          float z = p.z - at.y;
          return vec3(p.x, at.x + y * cos(a) - z * sin(a), at.y + y * sin(a) + z * cos(a));
        }
        vec3 turnN(vec3 n, float a) {
          return vec3(n.x, n.y * cos(a) - n.z * sin(a), n.y * sin(a) + n.z * cos(a));
        }
        varying vec3 vTint;`)
      // Soft shading like the cast (C7): the body moves before its normals are used, so normals and points turn together.
      // `uv` is never read, so position, normal and the instance matrix leave room for every attribute within WebGL's 16.
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(normal);
        vec3 transformed = vec3(position);
        vTint = aBase.rgb + aW.x * aSkin.rgb + aW.y * aTop.rgb + aW.z * aLegs + aW.w * aHair + aBase.w * aThing;
        ${FOLK_MOVE}`)
      .replace('vec3 bbN = normal;', 'vec3 bbN = objectNormal;')
      .replace('#include <begin_vertex>', '');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vTint;')
      // Lit like the cast on the street, so faces read in the shade (F2).
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * 0.3;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'bb-folk';
  return m;
}

// ---------------------------------------------------------------------------------------------------------------- drawing

/** Nine attributes of its own at most: with position, normal, uv and the instance matrix, WebGL counts every one declared, to 16. */
const INSTANCED = { aSkin: 4, aTop: 4, aLegs: 3, aHair: 3, aThing: 3, aMove: 4 } as const;
export type Instanced = keyof typeof INSTANCED;
export type FolkSlot = { mesh: THREE.InstancedMesh; at: Record<Instanced, THREE.InstancedBufferAttribute>; i: number };

interface Kind {
  mesh: THREE.InstancedMesh;
  at: Record<Instanced, THREE.InstancedBufferAttribute>;
  n: number;
  /** For sizing a person: their eye height in this body. */
  eyes: number;
}

/** One instanced mesh for each body and build in use. */
export class Folk {
  readonly group = new THREE.Group();
  private readonly kinds = new Map<string, Kind>();

  constructor(private readonly most: number) {}

  /** The body's eye height if it can be drawn now; asks for it if not. */
  eyes(body: number, tier: Tier): number | null {
    const key = `${tier}:${body}`;
    const have = this.kinds.get(key);
    if (have) return have.eyes;
    const b = bodyOf(body, tier);
    if (!b) return null;
    const g = assemble(b);
    const at = {} as Kind['at'];
    for (const [k, size] of Object.entries(INSTANCED) as [Instanced, number][]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(this.most * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      at[k] = a;
    }
    const mesh = new THREE.InstancedMesh(g, material(new THREE.Vector3(b.shoulder[0], b.shoulder[1], b.hip), new THREE.Vector4(b.knee[0], b.knee[1], b.ankle[0], b.ankle[1]), new THREE.Vector2(b.elbow[0], b.elbow[1])), this.most);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.name = `folk ${BODIES[body]?.id} ${tier}`;
    this.group.add(mesh);
    const kind = { mesh, at, n: 0, eyes: b.eyes[1] };
    this.kinds.set(key, kind);
    return kind.eyes;
  }

  /** Has a body built ahead of need, in the worker, so it is ready when someone comes close. */
  prepare(body: number, tier: Tier) {
    bodyOf(body, tier);
  }

  begin() {
    for (const k of this.kinds.values()) k.n = 0;
  }

  /** The next free instance of a body, or null when it is full. */
  slot(body: number, tier: Tier): FolkSlot | null {
    const k = this.kinds.get(`${tier}:${body}`);
    if (!k || k.n >= this.most) return null;
    return { mesh: k.mesh, at: k.at, i: k.n++ };
  }

  end() {
    for (const k of this.kinds.values()) {
      k.mesh.count = k.n;
      k.mesh.visible = k.n > 0;
      if (!k.n) continue;
      k.mesh.instanceMatrix.needsUpdate = true;
      for (const a of Object.values(k.at)) a.needsUpdate = true;
    }
  }

  /** Triangles in one person of a body that is ready. */
  triangles(body: number, tier: Tier): number {
    const k = this.kinds.get(`${tier}:${body}`);
    return k ? k.mesh.geometry.attributes.position!.count / 3 : Infinity;
  }

  /** Triangles drawn this frame. */
  get drawn() {
    let t = 0;
    for (const k of this.kinds.values()) t += k.n * (k.mesh.geometry.attributes.position!.count / 3);
    return t;
  }

  dispose() {
    for (const k of this.kinds.values()) {
      k.mesh.geometry.dispose();
      (k.mesh.material as THREE.Material).dispose();
      THREE.InstancedMesh.prototype.dispose.call(k.mesh);
    }
    this.kinds.clear();
  }
}

