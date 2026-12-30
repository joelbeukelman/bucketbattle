import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExtraDef } from '@bb/schema';
import { applyCity } from './city-material';
import type { QualityTier } from '@bb/engine';
import { frameStats } from './frame-stats';
import { bodyFor } from './bodies';
import { ELBOW_MOST, ELBOW_PACK, Folk, type FolkSlot } from './folk';
import { box, EYES, HAIR, ITEMS, LEGS, LIMB, loft, SHOES, SKIN, STYLES, things, TOP, type Item } from './people-parts';
export { BOARD, ITEMS, STYLES, WEARS, type Item } from './people-parts';

/**
 * Onlookers: hard-faceted little people (C7), all in one draw. One mesh holds a body and every hairstyle; the vertex shader gives each
 * instance its colours, hides the hair it doesn't have, and swings its arms and legs. About 330 triangles each in a battle,
 * half that on the street, where they are 40 pixels tall.
 */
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
  things(add, near);
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const DECLARE = `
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
  varying vec3 vTint;`;
const MOVE = `
  {
    float slot = aPart.x;
    vTint = slot < 0.5 ? aSkin : slot < 1.5 ? aTop : slot < 2.5 ? aLegs : slot < 3.5 ? aHair : slot < 4.5 ? vec3(0.75, 0.72, 0.66) : slot < 5.5 ? vec3(0.012) : aThing;
    if (aPart.z > 0.5 && abs(aPart.z - aMove.w) > 0.5) transformed = vec3(0.0, 1.3, 0.0);
    // Things they don't have fold away inside the body.
    if (aKit.x > 0.5 && abs(aKit.x - aGear.x) > 0.5) transformed = vec3(0.0, 1.0, 0.0);
    if (aKit.y > 0.5 && mod(floor(aGear.y / aKit.y), 2.0) < 0.5) transformed = vec3(0.0, 1.0, 0.0);
    // A child's head is big for their size.
    if (aKit.x < 0.5 && aPart.y < 0.5 && transformed.y > 1.15) transformed = vec3(0.0, 1.17, 0.0) + (transformed - vec3(0.0, 1.17, 0.0)) * abs(aGear.z);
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
  }`;

const material = () => {
  const m = applyCity(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, side: THREE.FrontSide }));
  const city = m.onBeforeCompile;
  m.onBeforeCompile = (shader, gl) => {
    city(shader, gl);
    // Someone drawn with a full body only casts their shadow from here: a head size below 0 says so.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${DECLARE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${MOVE}\nif (aGear.z < 0.0) transformed = vec3(0.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vTint;')
      // A little light of their own, so faces read in the shade (F2).
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * 0.22;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'bb-people';
  return m;
};

/** Everybody's shadow, near or far, from the simple bodies: the shadow pass moves them as the colour pass does. */
const depthMaterial = () => {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${DECLARE}`).replace('#include <begin_vertex>', `#include <begin_vertex>${MOVE}`);
  };
  depth.customProgramCacheKey = () => 'bb-people-depth';
  return depth;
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
  /** Which full body they have close up (bodies.ts), or none. */
  body?: number;
}
export function lookOfPerson(seed: number): Look {
  const r = (n: number) => {
    const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const pick = <T,>(all: T[], n: number) => all[Math.floor(r(n) * all.length)]!;
  const style = Math.floor(r(5) * STYLES);
  const top = pick(CLOTHES, 2);
  // A second colour for the trims and gear of a full body: another of the clothes colours.
  const thing = CLOTHES[(CLOTHES.indexOf(top) + 1 + Math.floor(r(7) * (CLOTHES.length - 1))) % CLOTHES.length]!;
  return { skin: pick(SKINS, 1), top, legs: pick(TROUSERS, 3), hair: pick(HAIRS, 4), style, size: 0.84 + r(6) * 0.24, thing, body: bodyFor('adult', style, undefined, Math.floor(r(8) * 997)) };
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
  /** Radians each elbow bends, forearm forward and up. Close up only. */
  elbowL?: number;
  elbowR?: number;
  /** A runner's lean forward, in radians: their knees come up too. Close up only. */
  run?: number;
  look: Look;
}

/**
 * How many people get a full body (folk.ts, ADR-0018) and from how big on screen, in CSS pixels from head to toe. `hero` is the battle
 * build, `map` the street build; everyone else is drawn the simple way.
 */
export interface Detail {
  hero: number;
  heroPx: number;
  map: number;
  mapPx: number;
  /** Most triangles the full bodies may draw between them. */
  triangles: number;
}
/** On the street most people are 60 to 120 pixels tall and get the drummers' street build; zoomed right in, the nearest few get the battle build. */
export const STREET_DETAIL: Detail = { hero: 4, heroPx: 150, map: 24, mapPx: 34, triangles: 30_000 };
/** Behind a battle the crowd is close. */
export const BATTLE_DETAIL: Detail = { hero: 12, heroPx: 70, map: 40, mapPx: 16, triangles: 90_000 };
/** Performing on the street (ADR-0023), the camera looks straight at the crowd: the front rows get the battle build where there is room. */
export const PERFORM_DETAIL: Detail = { hero: 12, heroPx: 70, map: 24, mapPx: 20, triangles: 90_000 };
/** The whole frame's triangles (ARCHITECTURE §7), less a margin. A battle build goes in place of a street build only where it fits under this. */
const FRAME_BUDGET = 300_000 - 6_000;
/** No full bodies: the simple people alone, as before. */
export const NO_DETAIL: Detail = { hero: 0, heroPx: Infinity, map: 0, mapPx: Infinity, triangles: 0 };
/** How much of the detail each quality tier keeps (F6): slower phones get fewer full bodies, the slowest none of the battle build. */
const KEEP: Record<QualityTier, { hero: number; map: number }> = { full: { hero: 1, map: 1 }, mood: { hero: 0.5, map: 0.8 }, clean: { hero: 0, map: 0.5 } };
/** `?folk=0` draws everyone the simple way, to compare. */
const SIMPLE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('folk') === '0';

type Instanced = 'aSkin' | 'aTop' | 'aLegs' | 'aHair' | 'aMove' | 'aGear' | 'aThing';
type Slot = { mesh: THREE.InstancedMesh; at: Record<Instanced, THREE.InstancedBufferAttribute>; i: number };

/** One person into one instance: where they are, their colours, what they hold and how their limbs swing. */
function write({ mesh, at, i }: Slot, { x, y, z, heading, armL, armR, legs, look, elbowL = 0, elbowR = 0 }: Stance, size: number, shadowOnly = false) {
  mesh.setMatrixAt(i, m4.compose(p3.set(x, y, z), q.setFromEuler(e3.set(0, heading, 0)), s3.setScalar(size)));
  const paint = (a: THREE.InstancedBufferAttribute, color: string) => {
    c.set(color);
    a.setXYZ(i, c.r, c.g, c.b);
  };
  paint(at.aSkin, look.skin);
  paint(at.aTop, look.top);
  paint(at.aLegs, look.legs);
  // A cap is as bright as a shirt.
  paint(at.aHair, look.style === 3 ? look.top : look.hair);
  // No elbows here: a straight arm goes about where the bent one puts the hand.
  at.aMove.setXYZW(i, armL - elbowL * 0.55, armR - elbowR * 0.55, legs, look.style);
  paint(at.aThing, look.thing ?? look.top);
  at.aGear.setXYZW(i, ITEMS[look.item ?? 'none'], look.wear ?? 0, (look.head ?? 1) * (shadowOnly ? -1 : 1), look.stoop ?? 0);
}

/** An elbow's bend as the fraction folk.ts reads beside a whole number. */
const elbow = (radians = 0) => (Math.min(ELBOW_MOST, Math.max(0, radians)) / ELBOW_MOST) * ELBOW_PACK;

/** The same for a full body (folk.ts), which packs what it has and wears in with its colours. */
function writeFolk({ mesh, at, i }: FolkSlot, { x, y, z, heading, armL, armR, legs, look, elbowL, elbowR, run }: Stance, size: number) {
  mesh.setMatrixAt(i, m4.compose(p3.set(x, y, z), q.setFromEuler(e3.set(0, heading, 0)), s3.setScalar(size)));
  c.set(look.skin);
  at.aSkin.setXYZW(i, c.r, c.g, c.b, (look.wear ?? 0) + elbow(elbowL));
  c.set(look.top);
  at.aTop.setXYZW(i, c.r, c.g, c.b, ITEMS[look.item ?? 'none'] + elbow(elbowR));
  for (const [a, color] of [[at.aLegs, look.legs], [at.aHair, look.hair], [at.aThing, look.thing ?? look.top]] as const) {
    c.set(color);
    a.setXYZ(i, c.r, c.g, c.b);
  }
  at.aMove.setXYZW(i, armL, armR, legs, run ? -Math.max(0.01, run) : (look.stoop ?? 0));
}

const eye = new THREE.Vector3();
const sphere = new THREE.Sphere();

/**
 * Everyone who is drawn: full bodies for whoever is big on screen, the simple mesh for the rest, and everybody's shadow from the
 * simple mesh. `begin`, `add` for each person in view, `end`. Add `object` to the scene.
 */
export class People {
  readonly object = new THREE.Group();
  /** The simple people. */
  readonly mesh: THREE.InstancedMesh;
  private readonly folk: Folk;
  private readonly at: Record<Instanced, THREE.InstancedBufferAttribute>;
  private readonly crowd: Stance[] = [];
  /** Who has a full body this frame. */
  private readonly full: boolean[] = [];
  private readonly order: number[] = [];
  /** The camera, set by `view`: where it is, and how many pixels a metre is at one metre away. */
  private readonly from = new THREE.Vector3(0, 1e6, 0);
  private pxPerMetre = 0;
  /** What the camera sees: nobody out of view needs a full body. */
  private readonly frustum = new THREE.Frustum();
  private framed = false;
  private tier: QualityTier = 'full';

  /** How many full bodies, of which build, from how big: may change from frame to frame (PERFORM_DETAIL while performing). */
  detail: Detail;
  /** What the full bodies drew last frame beyond the street build: the rest of that frame is everything else. */
  private upgraded = 0;

  constructor(private readonly most: number, near: boolean, detail: Detail = near ? BATTLE_DETAIL : STREET_DETAIL) {
    this.detail = detail;
    const g = personGeometry(near);
    const attributes = () => {
      const attribute = (size: number) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size);
        a.setUsage(THREE.DynamicDrawUsage);
        return a;
      };
      return { aSkin: attribute(3), aTop: attribute(3), aLegs: attribute(3), aHair: attribute(3), aMove: attribute(4), aGear: attribute(4), aThing: attribute(3) };
    };
    this.at = attributes();
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    this.mesh = new THREE.InstancedMesh(g, material(), most);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    this.mesh.customDepthMaterial = depthMaterial();
    this.mesh.castShadow = true;
    this.folk = new Folk(Math.max(detail.hero, detail.map, PERFORM_DETAIL.hero, PERFORM_DETAIL.map, 1));
    this.object.add(this.mesh, this.folk.group);
  }
  /** Whether everybody casts a shadow. */
  set shadows(on: boolean) {
    this.mesh.castShadow = on;
  }
  /** The camera they are seen from, the canvas's height in CSS pixels, and the quality tier: full bodies go to whoever looks big from there. */
  view(camera: THREE.Camera, height: number, tier: QualityTier = 'full') {
    this.tier = tier;
    camera.getWorldPosition(this.from);
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.framed = true;
    const fov = camera instanceof THREE.PerspectiveCamera ? camera.getEffectiveFOV() : 30;
    this.pxPerMetre = height / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
  }
  /** Builds the street build of these bodies ahead of need (in a worker), so a crowd isn't drawn simple while it is made. */
  prepare(bodies: Iterable<number | undefined>) {
    if (SIMPLE || !this.detail.map) return;
    for (const b of new Set(bodies)) if (b !== undefined && b >= 0) this.folk.prepare(b, 'map');
  }
  begin() {
    this.crowd.length = 0;
  }
  add(stance: Stance) {
    if (this.crowd.length < this.most && stance.scale > 0.01) this.crowd.push(stance);
  }
  end() {
    const { crowd, full, order, detail, folk } = this;
    folk.begin();
    full.length = 0;
    order.length = 0;
    // Nearest first. The size on screen is the person's height over their distance.
    const px = (s: Stance) => {
      eye.set(s.x, s.y + 1, s.z);
      if (this.framed && !this.frustum.intersectsSphere(sphere.set(eye, 1.4 * s.scale * s.look.size))) return 0;
      return (this.pxPerMetre * 1.7 * s.scale * s.look.size) / Math.max(0.5, eye.distanceTo(this.from));
    };
    const sizes = crowd.map(px);
    for (let i = 0; i < crowd.length; i++) order.push(i);
    order.sort((a, b) => sizes[b]! - sizes[a]!);
    const keep = KEEP[this.tier];
    let hero = SIMPLE ? 0 : Math.round(detail.hero * keep.hero);
    let map = SIMPLE ? 0 : Math.round(detail.map * keep.map);
    let triangles = detail.triangles * keep.map;
    // A battle build costs more than the street build it stands in for: that much more has to fit in what the last frame left over
    // (frameStats, which only the game keeps). The street builds themselves go on as they always have.
    let room = frameStats.triangles ? FRAME_BUDGET - Math.max(0, frameStats.triangles - this.upgraded) : Infinity;
    this.upgraded = 0;
    for (const i of order) {
      const s = crowd[i]!;
      const body = s.look.body ?? -1;
      const tier = body < 0 ? null : hero > 0 && sizes[i]! >= detail.heroPx ? 'hero' : map > 0 && sizes[i]! >= detail.mapPx ? 'map' : null;
      // Until a body is built, or when there are not enough triangles left for it, the street build stands in for the battle build,
      // and the simple one for both.
      const more = (t: 'hero' | 'map') => (t === 'hero' ? folk.triangles(body, 'hero') - (folk.eyes(body, 'map') !== null ? folk.triangles(body, 'map') : 0) : 0);
      const can = (t: 'hero' | 'map') => folk.eyes(body, t) !== null && folk.triangles(body, t) <= triangles && more(t) <= room;
      const fits = tier && (can(tier) ? tier : tier === 'hero' && map > 0 && can('map') ? 'map' : null);
      const slot = fits && folk.slot(body, fits);
      if (!slot || !fits) continue;
      full[i] = true;
      triangles -= folk.triangles(body, fits);
      room -= more(fits);
      this.upgraded += more(fits);
      if (fits === 'hero') hero--;
      else map--;
      // The same height as the simple body would have, measured to the eyes.
      const eyes = 1.17 + 0.23 * (s.look.head ?? 1);
      writeFolk(slot, s, s.scale * s.look.size * (eyes / folk.eyes(body, fits)!));
    }
    // Everyone goes in the simple mesh, for the shadows; whoever has a full body shows only there.
    for (let i = 0; i < crowd.length; i++) write({ mesh: this.mesh, at: this.at, i }, crowd[i]!, crowd[i]!.scale * crowd[i]!.look.size, !!full[i]);
    this.mesh.count = crowd.length;
    this.mesh.visible = crowd.length > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
    folk.end();
  }
  /** Triangles drawn this frame by the full bodies. */
  get detailTriangles() {
    return this.folk.drawn;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.customDepthMaterial?.dispose();
    // Not `mesh.dispose()`: React Three Fiber blanks that on objects it doesn't own.
    THREE.InstancedMesh.prototype.dispose.call(this.mesh);
    this.folk.dispose();
  }
}
