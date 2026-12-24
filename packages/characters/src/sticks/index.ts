import * as THREE from 'three';
import type { StickLook } from '@bb/schema';
import { Carver } from './carver';
import { LIGHT, LIT } from './light';
import { SHAPES } from './shapes';

export { STICK_PARTS } from './parts';

/** `hand`: in first person and in the shop. `battle` and `street`: in a character's hands. */
export type StickDetail = 'hand' | 'battle' | 'street';
/** Length of every stick as built, along +Y from its tip at 0. */
export const STICK_LENGTH = 10;

const four = ([a, b, c, d]: string[]) => [a!, b!, c!, d ?? c!] as const;

/** One stick, as one geometry. Draw it with `stickMaterial`, or let a character's own material have it. */
export function buildStick({ shape, colors, width = 1 }: StickLook, detail: StickDetail): THREE.BufferGeometry {
  const g = shaped(shape, four(colors), detail);
  return width === 1 ? g : g.scale(width, 1, width);
}

function shaped(shape: StickLook['shape'], c: ReturnType<typeof four>, detail: StickDetail) {
  if (detail === 'hand') {
    const k = new Carver();
    SHAPES[shape](k, c);
    return k.build();
  }
  return light(shape, c, detail === 'battle' ? 7 : 3);
}

/** The light version, painted in vertex colours only. */
function light(shape: StickLook['shape'], colors: ReturnType<typeof four>, sides: number) {
  const rows = LIGHT[shape](colors);
  const k = new Carver();
  const first = rows[0]!;
  const last = rows.at(-1)!;
  if (first[1] > 0) k.turn('wood', [[first[0], 0], [first[0], first[1]]], first[2], { sides, flat: first[3] });
  rows.slice(0, -1).forEach((row, i) => {
    const next = rows[i + 1]!;
    k.turn(LIT[shape]?.(row[2], colors) ? 'glow' : 'wood', [[row[0], row[1]], [next[0], next[1]]], row[2], { sides, flat: row[3] });
  });
  k.turn('wood', [[last[0], last[1]], [last[0], 0]], last[2], { sides, flat: last[3] });
  const g = k.build();
  const color = g.attributes.color as THREE.BufferAttribute;
  const surface = g.attributes.surface as THREE.BufferAttribute;
  for (let i = 0; i < color.count; i++) if (surface.getZ(i) > 0) color.setXYZ(i, color.getX(i) * 1.7, color.getY(i) * 1.7, color.getZ(i) * 1.7);
  g.deleteAttribute('surface');
  return g;
}

/** For the `hand` version: wood, steel and light in one material. */
export function stickMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surface;\nvarying vec3 vSurface;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurface;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vSurface.z;');
  };
  m.customProgramCacheKey = () => 'bb-stick';
  return m;
}
