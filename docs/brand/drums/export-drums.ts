// Exports the game's own drum geometry to PLY for render.py. Bare imports resolve from a package, so copy this file to
// packages/play/.scratch/ and run there: npx tsx .scratch/export-drums.ts <out dir>
/** Scratch: export the game's own bucket-drum geometry (characters' hero instrument, the first-person kit bucket, sticks) to PLY for offline renders. */
import * as THREE from 'three';
import { writeFileSync, readFileSync } from 'node:fs';
import { CharacterDef } from '@bb/schema';
import { buildStick } from '@bb/characters';
import { buildRig, computeDims } from '../../characters/src/rig';
import { buildInstrument } from '../../characters/src/parts/props';
import { detail } from '../../characters/src/geometry';
import { PLAIN_PAIR, PAIRS, lookOfPair } from '../src/sticks';

const OUT = process.argv[2]!;
const parts: Record<string, { file: string; roughness: number; metalness: number }[]> = {};
function ply(name: string, geoms: { g: THREE.BufferGeometry; m: THREE.Matrix4; color?: THREE.Color }[]) {
  const P: number[] = [], C: number[] = [];
  for (const { g: g0, m, color } of geoms) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m);
    const pos = g.attributes.position!, col = g.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      P.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (col) C.push(col.getX(i), col.getY(i), col.getZ(i)); else C.push(color!.r, color!.g, color!.b);
    }
  }
  const n = P.length / 3, f = n / 3;
  let s = `ply\nformat ascii 1.0\nelement vertex ${n}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${f}\nproperty list uchar int vertex_indices\nend_header\n`;
  const lin = (c: number) => Math.round(Math.min(1, Math.max(0, new THREE.Color().setRGB(c, c, c).convertLinearToSRGB().r)) * 255);
  for (let i = 0; i < n; i++) s += `${P[i * 3]!.toFixed(5)} ${P[i * 3 + 1]!.toFixed(5)} ${P[i * 3 + 2]!.toFixed(5)} ${lin(C[i * 3]!)} ${lin(C[i * 3 + 1]!)} ${lin(C[i * 3 + 2]!)}\n`;
  for (let i = 0; i < f; i++) s += `3 ${i * 3} ${i * 3 + 1} ${i * 3 + 2}\n`;
  writeFileSync(`${OUT}/${name}.ply`, s);
  return `${name}.ply`;
}
/** The instrument group of a character, by material, in metres relative to the group's ground point. */
function instrument(key: string, def: CharacterDef) {
  detail.close = true;
  const parsed = CharacterDef.parse(def);
  const d = computeDims(parsed, 'hero');
  const { root, rig } = buildRig(d);
  buildInstrument(parsed, d, rig as any, root, 'apose');
  root.updateMatrixWorld(true);
  const ins = root.getObjectByName('instrument')!;
  const H = d.H;
  const inv = new THREE.Matrix4().copy(ins.matrixWorld).invert();
  const by = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4; color: THREE.Color }[]>();
  ins.traverse((o: any) => {
    if (!o.isMesh) return;
    const mat = o.material as THREE.MeshStandardMaterial;
    const k = `${mat.roughness.toFixed(2)}_${mat.metalness.toFixed(2)}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k)!.push({ g: o.geometry, m: new THREE.Matrix4().makeScale(1 / H, 1 / H, 1 / H).multiply(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)), color: mat.color });
  });
  parts[key] = [...by].map(([k, list], i) => { const [r, m] = k.split('_').map(Number); return { file: ply(`${key}-${i}`, list), roughness: r!, metalness: m! }; });
}
const char = (id: string) => CharacterDef.parse(JSON.parse(readFileSync(`../../assets/data/characters/${id}.json`, 'utf8')));
const busker = char('00-busker');
instrument('busker-stack', busker);
instrument('player-stack', { ...busker, instrument: { kind: 'bucket-stack', color: '#2fc6b8', color2: '#f6b91f' } });
instrument('metal-double', char('02-metal'));
instrument('red-double', { ...char('02-metal'), instrument: { kind: 'double-bucket', color: '#e63946', color2: '#e63946' } });

// The first-person kit bucket, profile copied from packages/play/src/battle/Kit.tsx (not exported there).
const FACETS = 16;
type Row = [number, number, string];
function turned(rows: Row[]) {
  const position: number[] = [], color: number[] = [];
  const c = new THREE.Color();
  const at = ([r, y]: Row, i: number) => { const a = (i / FACETS) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (let n = 0; n < rows.length - 1; n++) {
    const [inner, outer] = [rows[n]!, rows[n + 1]!];
    c.set(outer[2]);
    for (let i = 0; i < FACETS; i++) {
      const tris = [[at(inner, i), at(outer, i), at(outer, i + 1)]];
      if (inner[0] > 0) tris.push([at(inner, i), at(outer, i + 1), at(inner, i + 1)]);
      for (const p of tris.flat()) { position.push(...p); color.push(c.r, c.g, c.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}
const tone = (hex: string, l: number) => `#${new THREE.Color(hex).offsetHSL(0, 0, l).getHexString()}`;
function kitBucket(color: string) {
  const [line, steel] = [tone(color, -0.16), '#a3a6ad'];
  return turned([
    [0, -0.1, color], [0.66, -0.1, color], [0.675, -0.085, line], [0.8, -0.075, color], [0.94, -0.005, color], [0.955, 0.005, line], [1, 0, color], [1, -0.05, color],
    [1.045, -0.06, steel], [1.045, -0.085, steel], [0.93, -0.1, steel], [1.0, -0.7, color], [1.09, -0.72, color], [1.1, -0.82, color], [1.03, -0.84, line], [1.1, -1.5, color],
  ]);
}
const I = new THREE.Matrix4();
for (const [k, c] of [['kit-teal', '#2fc6b8'], ['kit-yellow', '#f6b91f'], ['kit-red', '#e63946'], ['kit-pink', '#ff6fa8'], ['kit-blue', '#6f7bff'], ['kit-gold', '#e6a817']] as const)
  parts[k] = [{ file: ply(k, [{ g: kitBucket(c), m: I }]), roughness: 0.6, metalness: 0 }];

// Sticks: the plain starter pair and every other pair, in first-person detail (10 units long, tip at 0).
for (const pair of [PLAIN_PAIR, ...PAIRS.filter((p) => p !== PLAIN_PAIR)].slice(0, 6)) {
  const g = buildStick(lookOfPair(pair, { sticks: {} } as any), 'hand');
  parts[`stick-${pair.id}`] = [{ file: ply(`stick-${pair.id}`, [{ g, m: I }]), roughness: 0.55, metalness: 0 }];
}
writeFileSync(`${OUT}/parts.json`, JSON.stringify(parts, null, 1));
console.log(Object.keys(parts).join(' '));
