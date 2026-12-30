import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PetDef } from '@bb/schema';
import { smoothNormals } from '@bb/characters';
import { applyCity } from './city-material';

/**
 * Dogs and cats (ADR-0017), soft and rounded like the people and all in one draw. One mesh is a middling dog with both kinds of ear and
 * three kinds of tail; each instance is stretched to its breed (`PetDef` length and height) and the vertex shader hides the ears and
 * tail it hasn't got, swings its legs, wags, turns its head, sits or lies down. About 1,500 triangles each.
 */
const COAT = 0;
const PATCH = 1;
const DARK = 2;
const LIMB = { none: 0, legFL: 1, legFR: 2, legBL: 3, legBR: 4, tail: 5, head: 6 };

function petGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  /** `style`: 1 floppy ears, 2 pointy; 3 tail up, 4 tail down, 5 long tail. 0 always shows. */
  const add = (g: THREE.BufferGeometry, slot: number, limb = LIMB.none, style = 0) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute('uv');
    // Soft and rounded like the people (C7, 2026-12-26).
    smoothNormals(flat);
    const n = flat.attributes.position!.count;
    flat.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [slot, limb, style]).flat()), 3));
    parts.push(flat);
  };
  const blob = (sx: number, sy: number, sz: number, x: number, y: number, z: number, detail = 2) => new THREE.IcosahedronGeometry(1, detail).scale(sx, sy, sz).translate(x, y, z);
  /** A rounded leg or tail, standing on its bottom end. */
  const tube = (r: number, h: number, x: number, y: number, z: number, tip = 0.8) => new THREE.CylinderGeometry(r * tip, r, h, 8, 2).translate(x, y + h / 2, z);
  add(blob(0.15, 0.14, 0.31, 0, 0.43, 0), COAT);
  add(blob(0.11, 0.1, 0.1, 0, 0.39, 0.22, 1), PATCH);
  // Head: a round skull, a soft muzzle, a nose and two shining eyes.
  add(blob(0.115, 0.11, 0.12, 0, 0.6, 0.33), COAT, LIMB.head);
  add(blob(0.05, 0.042, 0.07, 0, 0.555, 0.43, 1), PATCH, LIMB.head);
  add(blob(0.022, 0.017, 0.016, 0, 0.575, 0.5, 1), DARK, LIMB.head);
  for (const s of [1, -1]) {
    add(blob(0.016, 0.018, 0.01, s * 0.048, 0.625, 0.43, 1), DARK, LIMB.head);
    add(blob(0.028, 0.065, 0.018, 0, 0, 0, 1).rotateZ(s * 0.18).translate(s * 0.105, 0.56, 0.31), COAT, LIMB.head, 1);
    add(new THREE.ConeGeometry(0.045, 0.1, 6).translate(s * 0.065, 0.73, 0.31), COAT, LIMB.head, 2);
  }
  // Legs, with round paws in the second colour.
  for (const [x, z, limb] of [[0.085, 0.2, LIMB.legFL], [-0.085, 0.2, LIMB.legFR], [0.085, -0.2, LIMB.legBL], [-0.085, -0.2, LIMB.legBR]] as const) {
    add(tube(0.032, 0.32, x, 0.02, z, 0.85), COAT, limb);
    add(blob(0.036, 0.026, 0.048, x, 0.022, z + 0.012, 1), PATCH, limb);
  }
  // Tails, from the rump.
  add(tube(0.02, 0.2, 0, 0, 0, 0.5).rotateX(-0.6).translate(0, 0.46, -0.3), COAT, LIMB.tail, 3);
  add(tube(0.02, 0.2, 0, -0.2, 0, 0.5).rotateX(0.5).translate(0, 0.46, -0.3), COAT, LIMB.tail, 4);
  add(tube(0.017, 0.3, 0, 0, 0, 0.8).rotateX(-0.25).translate(0, 0.44, -0.3), COAT, LIMB.tail, 5);
  add(tube(0.014, 0.12, 0, 0, 0, 0.6).rotateX(0.6).translate(0, 0.72, -0.37), COAT, LIMB.tail, 5);
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const material = () => {
  const m = applyCity(new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  const city = m.onBeforeCompile;
  m.onBeforeCompile = (shader, gl) => {
    city(shader, gl);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aPart;
        attribute vec3 aCoat;
        attribute vec3 aPatch;
        /** Legs swing, tail wag, head turn, then 0 standing, 1 sitting, 2 lying. */
        attribute vec4 aPose;
        /** Ears (1 floppy, 2 pointy), tail (3 up, 4 down, 5 long). */
        attribute vec2 aStyle;
        varying vec3 vTint;
        vec2 turn(vec2 p, vec2 pivot, float a) {
          vec2 d = p - pivot;
          return pivot + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
        }`)
      // The body moves before its normals are used, so the normals turn with it.
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(normal);
        vec3 transformed = vec3(position);
        {
          float slot = aPart.x;
          float limb = aPart.y;
          float style = aPart.z;
          vTint = slot < 0.5 ? aCoat : slot < 1.5 ? aPatch : vec3(0.02);
          if (style > 0.5 && abs(style - aStyle.x) > 0.5 && abs(style - aStyle.y) > 0.5) transformed = vec3(0.0, 0.4, 0.0);
          float sit = clamp(aPose.w, 0.0, 1.0);
          float lie = clamp(aPose.w - 1.0, 0.0, 1.0);
          if (limb > 0.5 && limb < 4.5) {
            float a = (limb < 1.5 || limb > 3.5) ? aPose.x : -aPose.x;
            transformed.yz = turn(transformed.yz, vec2(0.33, transformed.z > 0.0 ? 0.2 : -0.2), a);
            objectNormal.yz = turn(objectNormal.yz, vec2(0.0), a);
            // Sitting, the front legs prop the chest up.
            if (limb < 2.5) transformed.y *= 1.0 + sit * 0.62;
            transformed.y *= 1.0 - lie * 0.7;
          }
          if (limb > 4.5 && limb < 5.5) { transformed.xz = turn(transformed.xz, vec2(0.0, -0.3), aPose.y); objectNormal.xz = turn(objectNormal.xz, vec2(0.0), aPose.y); }
          if (limb > 5.5) { transformed.xz = turn(transformed.xz, vec2(0.0, 0.26), aPose.z); objectNormal.xz = turn(objectNormal.xz, vec2(0.0), aPose.z); }
          if (limb < 0.5 || limb > 2.5) { transformed.yz = turn(transformed.yz, vec2(0.3, -0.2), -0.55 * sit); objectNormal.yz = turn(objectNormal.yz, vec2(0.0), -0.55 * sit); }
          if (limb < 0.5 || limb > 4.5) transformed.y = mix(transformed.y, transformed.y * 0.5 - 0.02, lie);
        }`)
      .replace('#include <begin_vertex>', '')
      .replace('vec3 bbN = normal;', 'vec3 bbN = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vTint;')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * 0.2;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'bb-pets';
  return m;
};

/** How one animal looks for as long as it is about. */
export interface PetLook {
  def: PetDef;
  coat: string;
  patch: string;
}
export function lookOfPet(def: PetDef, seed: number): PetLook {
  const r = (n: number) => {
    const v = Math.sin(seed * 91.7 + n * 47.3) * 43758.5453;
    return v - Math.floor(v);
  };
  return { def, coat: def.coats[Math.floor(r(1) * def.coats.length)]!, patch: def.patches[Math.floor(r(2) * def.patches.length)]! };
}

export interface PetStance {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** 0 hides it. */
  scale: number;
  legs: number;
  wag: number;
  /** Radians, from where it faces. */
  look: number;
  /** 0 standing, 1 sitting, 2 lying down. */
  pose: number;
  pet: PetLook;
}

/** Collar height and how far ahead of its middle, for a lead: at scale 1, before the breed stretches it. */
export const COLLAR: [number, number] = [0.55, 0.28];

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e3 = new THREE.Euler();
const p3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const c = new THREE.Color();

export class Pets {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly at: Record<'aCoat' | 'aPatch' | 'aPose' | 'aStyle', THREE.InstancedBufferAttribute>;

  constructor(private readonly most: number) {
    const g = petGeometry();
    const attribute = (size: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, most) * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    this.at = { aCoat: attribute(3), aPatch: attribute(3), aPose: attribute(4), aStyle: attribute(2) };
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    this.mesh = new THREE.InstancedMesh(g, material(), Math.max(1, most));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.count = 0;
  }
  begin() {
    this.n = 0;
  }
  add({ x, y, z, heading, scale, legs, wag, look, pose, pet }: PetStance) {
    if (this.n >= this.most || scale <= 0.01) return;
    const i = this.n++;
    const { length, height } = pet.def;
    const wide = pet.def.kind === 'cat' ? 0.78 : (length + height) / 2;
    this.mesh.setMatrixAt(i, m4.compose(p3.set(x, y, z), q.setFromEuler(e3.set(0, heading, 0)), s3.set(wide * scale, height * scale, length * scale)));
    c.set(pet.coat);
    this.at.aCoat.setXYZ(i, c.r, c.g, c.b);
    c.set(pet.patch);
    this.at.aPatch.setXYZ(i, c.r, c.g, c.b);
    this.at.aPose.setXYZW(i, legs, wag, look, pose);
    this.at.aStyle.setXY(i, pet.def.ears === 'floppy' ? 1 : 2, pet.def.tail === 'up' ? 3 : pet.def.tail === 'down' ? 4 : 5);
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
    THREE.InstancedMesh.prototype.dispose.call(this.mesh);
  }
}
