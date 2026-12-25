import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildStick, STICK_LENGTH, stickMaterial } from '@bb/characters';
import type { StickLook } from '@bb/schema';
import { reducedMotion } from '../battle/transition';
import { RoomKit } from './sets/craft';
import type { RoomPlan } from './plan';
import { Furniture } from './RoomStage';

/** How long a pair on the wall is, in metres. */
const LONG = 0.56;
/** Thicker than life, to tell them apart from across the room. */
const THICK = 1.7;
const [PLASTER, PEGBOARD, HOLE, HONEY, WOOD, WOOD_DARK, TEAL, TEAL_LIGHT, CREAM, CHROME, BRASS, INK] = ['#e6d8bd', '#f0dcb4', '#d3b483', '#c98a4b', '#a8683a', '#7c4a2c', '#2f6f70', '#3f8a88', '#f6efe0', '#c9ced6', '#e6b64a', '#2b2836'] as const;
/** Sparkle, lacquer and bare maple, as drums come. */
const SHELLS = ['#d9983c', '#2f6f9a', '#a83a34', '#efe6d2', '#3f8a6a', '#8a4f2c', '#e0b060', '#4a3f7a', '#c9563f', '#2b3a4a'];

/**
 * A shop packed to the ceiling, after the user's photo of one: plank ceiling, brass lamp, honey shelves full of drums on three sides, big
 * bass drums along the top, and kits on a worn red rug. Still a few shapes and flat colours each (W6). The things that throw a shadow are
 * apart from the rest: nothing may darken the pairs.
 */
function furnish({ pegs, cell, counter, walls, rug }: RoomPlan) {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const [xs, ys] = [pegs.map((p) => p[0]), pegs.map((p) => p[1])];
  const [left, right] = [Math.min(...xs) - cell[0] * 0.6, Math.max(...xs) + cell[0] * 0.6];
  const [low, high] = [Math.min(...ys) - cell[1] * 0.58, Math.max(...ys) + cell[1] * 0.58];
  const [west, east] = walls;
  const top = high + 0.95;
  const DEEP = 16;
  /** The same shop every time you come in. */
  let seed = 7;
  const pick = (n: number) => (seed = (seed * 16807) % 2147483647) % n;

  const tom = (k: RoomKit, r: number, h: number, shell: string, x: number, y: number, z: number) => {
    k.cyl(r, r, h, shell, [x, y, z], undefined, 12);
    for (const at of [0, h - 0.03]) k.cyl(r * 1.05, r * 1.05, 0.03, CHROME, [x, y + at, z], undefined, 12);
    k.cyl(r * 0.96, r * 0.96, 0.012, CREAM, [x, y + h, z], undefined, 12);
    for (let i = 0; i < 5; i++) k.box(0.022, h * 0.55, 0.022, CHROME, [x + Math.sin(i * 1.26 + 0.3) * r * 1.02, y + h * 0.22, z + Math.cos(i * 1.26 + 0.3) * r * 1.02]);
  };
  /** On its side, head to the room. */
  const bass = (k: RoomKit, r: number, d: number, shell: string, x: number, y: number, z: number, hole = false) => {
    const disc = (r: number, d: number, color: string, z: number, seg = 18) => k.add(new THREE.CylinderGeometry(r, r, d, seg).rotateX(Math.PI / 2), color, [x, y, z]);
    disc(r, d, shell, z);
    disc(r * 1.04, 0.04, hole ? shell : CHROME, z + d / 2);
    disc(r * 0.93, 0.03, CREAM, z + d / 2 + 0.01);
    if (hole) disc(r * 0.3, 0.01, INK, z + d / 2 + 0.03, 14);
  };
  /** Shelves along a stretch of wall, in the wall's own directions, and whatever is for sale on them. */
  const shelves = (k: RoomKit, from: number, to: number, first: number, last: number, big: boolean) => {
    const [n, mid] = [Math.max(1, Math.round((to - from) / 1.5)), (from + to) / 2];
    const rows = Math.max(1, Math.round((last - first) / 0.62));
    const gap = (last - first) / rows;
    for (let i = 0; i <= n; i++) k.box(0.06, last - first + 0.05, 0.36, HONEY, [from + ((to - from) / n) * i, first, 0.18]);
    k.box(to - from, last - first, 0.02, WOOD_DARK, [mid, first, 0.01]);
    for (let row = 0; row <= rows; row++) {
      const y = first + row * gap;
      k.box(to - from + 0.06, 0.05, 0.38, HONEY, [mid, y, 0.19]);
      // The very top is for the big ones.
      if (row === rows && !big) continue;
      const r = row === rows ? 0.34 : 0.21;
      const count = Math.floor((to - from - 0.1) / (r * 2.35));
      for (let i = 0; i < count; i++) {
        const [x, shell] = [from + ((to - from) / count) * (i + 0.5), SHELLS[pick(SHELLS.length)]!];
        if (row === rows) bass(k, 0.32, 0.22, shell, x, y + 0.4, 0.2);
        else if (pick(4) === 0) bass(k, 0.2, 0.2, shell, x, y + 0.27, 0.2);
        else {
          const h = 0.15 + pick(3) * 0.06;
          tom(k, 0.17 + pick(3) * 0.015, h, shell, x, y + 0.05, 0.19);
          // Small ones are stacked.
          if (h < 0.2) tom(k, 0.15, 0.15, SHELLS[pick(SHELLS.length)]!, x, y + 0.05 + h, 0.19);
        }
      }
    }
  };

  // Floor, walls and the plank ceiling.
  const room = east - west;
  const middle = (west + east) / 2;
  const boards = Math.ceil(room / 0.42);
  for (let i = 0; i < boards; i++) {
    const x = west + (room / boards) * (i + 0.5);
    calm.box(room / boards - 0.012, 0.02, DEEP, ['#b98452', '#ad7746', '#c08d5a'][pick(3)]!, [x, -0.02, DEEP / 2]);
    calm.box(room / boards - 0.012, 0.05, DEEP, [WOOD_DARK, '#8a5533', '#6e4128'][pick(3)]!, [x, top, DEEP / 2]);
  }
  calm.box(room, 0.02, DEEP, '#5a3620', [middle, -0.05, DEEP / 2]);
  calm.box(room, 0.02, DEEP, '#4a2c1c', [middle, top + 0.06, DEEP / 2]);
  for (let z = 1.4; z < DEEP; z += 1.9) calm.box(room, 0.14, 0.16, '#5c3724', [middle, top - 0.12, z]);
  calm.box(room, top + 0.2, 0.1, PLASTER, [middle, -0.1, -0.12]);
  for (const [x, turn] of [[west + 0.05, 1], [east - 0.05, -1]] as const) calm.sheet(DEEP, top, PLASTER, [x, top / 2, DEEP / 2], [0, (turn * Math.PI) / 2, 0]);
  calm.box(room, 0.16, 0.05, WOOD, [middle, 0, -0.04]);

  // The pegboard, in a honey frame.
  calm.box(right - left, high - low, 0.05, PEGBOARD, [(left + right) / 2, low, -0.05]);
  const holes = [Math.round((right - left) / 0.28), Math.round((high - low) / 0.3)] as const;
  for (let x = 1; x < holes[0]; x++) for (let y = 1; y < holes[1]; y++) calm.box(0.024, 0.024, 0.01, HOLE, [left + ((right - left) / holes[0]) * x, low + ((high - low) / holes[1]) * y, -0.022]);
  for (const y of [low, high]) calm.box(right - left + 0.12, 0.08, 0.1, HONEY, [(left + right) / 2, y - 0.04, -0.03]);
  for (const x of [left, right]) calm.box(0.08, high - low, 0.1, HONEY, [x, low, -0.03]);
  for (const [x, y] of pegs) calm.box(0.035, 0.035, 0.1, BRASS, [x, y + 0.08, 0.01]);

  // Shelves: whatever the pegboard leaves of the back wall, and all of both sides.
  const under = Math.max(low, 1.75);
  if (left - west > 0.5) shelves(calm, west + 0.1, left - 0.12, under, high - 0.3, true);
  if (east - right > 0.5) shelves(calm, right + 0.12, east - 0.1, low < 1 ? 0.1 : under, high - 0.3, true);
  for (const [x, facing] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, facing);
    const along = facing > 0 ? [-9, -0.5] as const : [0.5, 9] as const;
    shelves(calm, along[0], along[1], 0.1, Math.min(high - 0.3, 3.2), true);
  }
  calm.at(0, 0, 0);

  // The counter, a till and a jar with sticks.
  const { x, width } = counter;
  solid.box(width, 0.86, 0.36, TEAL, [x, 0, 0.88]);
  for (let i = 0; i < 2; i++) solid.box(width / 2 - 0.12, 0.6, 0.03, TEAL_LIGHT, [x + (i - 0.5) * (width / 2 - 0.02), 0.14, 1.06]);
  solid.box(width + 0.12, 0.06, 0.48, HONEY, [x, 0.86, 0.88]);
  solid.box(width, 0.08, 0.38, WOOD_DARK, [x, 0, 0.89]);
  const till = x - width / 2 + 0.2;
  solid.box(0.28, 0.12, 0.24, '#a83a34', [till, 0.92, 0.9]);
  solid.box(0.24, 0.12, 0.1, '#c24a3f', [till, 1.04, 0.84], [-0.35, 0, 0]);
  for (let i = 0; i < 3; i++) solid.box(0.045, 0.025, 0.04, CREAM, [till - 0.07 + i * 0.07, 1.04, 0.97]);
  const jar = x + width / 2 - 0.16;
  solid.cyl(0.075, 0.065, 0.16, BRASS, [jar, 0.92, 0.9], undefined, 10);
  for (let i = 0; i < 4; i++) solid.cyl(0.011, 0.014, 0.3, ['#d9a866', '#e8c48a'][i % 2]!, [jar + (i - 1.5) * 0.025, 1, 0.9 + (i % 2) * 0.03], [0.05 * (i % 3), 0, (1.5 - i) * 0.12], 6);

  // Kits on the rug, low enough and far enough forward to leave everybody in sight.
  const kit = (x: number, z: number, turn: number, shell: string) => {
    solid.at(x, 0, z, turn);
    bass(solid, 0.33, 0.36, shell, 0, 0.36, 0.1, true);
    for (const s of [-1, 1]) tom(solid, 0.15, 0.2, shell, s * 0.19, 0.76, -0.02);
    tom(solid, 0.22, 0.36, shell, 0.6, 0.2, -0.15);
    tom(solid, 0.19, 0.15, CHROME, -0.58, 0.5, -0.15);
    solid.cyl(0.02, 0.02, 0.5, CHROME, [-0.58, 0, -0.15], undefined, 6);
    for (const s of [-1, 1]) {
      solid.cyl(0.015, 0.015, 1.05, CHROME, [s * 0.76, 0, 0.1], undefined, 6);
      solid.cyl(0.05, 0.28, 0.035, BRASS, [s * 0.76, 1.05, 0.1], [0.16, 0, s * 0.14], 16);
    }
    solid.at(0, 0, 0);
  };
  const [rx, rz] = rug;
  for (const [i, [w, d, color]] of ([[2.9, 2.2, '#7a2f38'], [2.7, 2, '#d9a05a'], [2.6, 1.9, '#9a3f44'], [1.9, 1.2, '#2f4a5e'], [1.75, 1.05, '#a8505a']] as const).entries()) calm.box(w, 0.012 + i * 0.004, d, color, [rx, 0, rz]);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) calm.box(0.12, 0.03, 0.12, i % 2 ? '#d9a05a' : '#e8d3a4', [rx - 1.12 + i * 0.28, 0, rz + s * 0.78], [0, Math.PI / 4, 0]);
  kit(rx - 0.72, rz + 0.1, 0.3, '#d9983c');
  kit(rx + 0.86, rz - 0.15, -0.3, '#8a4a2a');

  // A brass lamp with bare bulbs.
  const [lx, ly] = [(left + right) / 2, high + 0.32];
  calm.cyl(0.02, 0.02, top - ly, BRASS, [lx, ly, 0.9], undefined, 6);
  calm.cyl(0.14, 0.05, 0.1, BRASS, [lx, ly, 0.9], undefined, 10);
  for (let i = 0; i < 5; i++) {
    const [bx, bz] = [lx + Math.sin(i * 1.257) * 0.3, 0.9 + Math.cos(i * 1.257) * 0.3];
    calm.box(0.3, 0.025, 0.025, BRASS, [lx + (bx - lx) / 2, ly + 0.02, 0.9 + (bz - 0.9) / 2], [0, i * 1.257 - Math.PI / 2, 0]);
    calm.cyl(0.035, 0.05, 0.07, BRASS, [bx, ly - 0.03, bz], undefined, 8);
    calm.add(new THREE.IcosahedronGeometry(0.075, 1), '#ffe2a8', [bx, ly - 0.09, bz], undefined, 1.7);
  }

  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
}

/** Crossed on its peg. The one you pick comes off the wall. */
function Pair({ look, at, on, material }: { look: StickLook; at: [number, number]; on: boolean; material: THREE.Material }) {
  const ref = useRef<THREE.Mesh>(null!);
  const key = JSON.stringify(look);
  const geometry = useMemo(() => {
    const one = buildStick(look, 'hand');
    const two = [-1, 1].map((side) => one.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(side * 0.24, -0.45, side * 0.05), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.5, side * 0.5, 'ZYX')), new THREE.Vector3(THICK, 1, THICK).divideScalar(STICK_LENGTH))));
    const merged = mergeGeometries(two)!;
    [one, ...two].forEach((g) => g.dispose());
    return merged;
  }, [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const out = useRef(0);
  useFrame(({ clock }, dt) => {
    out.current += (Number(on) - out.current) * (reducedMotion() ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 9));
    const k = out.current;
    ref.current.position.set(at[0], at[1] + 0.06 + k * 0.03, 0.06 + k * 0.3);
    ref.current.scale.setScalar(LONG * (1 + k * 0.35));
    ref.current.rotation.y = reducedMotion() ? 0 : Math.sin(clock.elapsedTime * 1.6) * 0.45 * k;
  });
  return <mesh ref={ref} geometry={geometry} material={material} castShadow />;
}

/** The drum shop's walls, wares and pairs of sticks, in the colours they are shown in. */
export function DrumRoom({ plan, looks, picked }: { plan: RoomPlan; looks: StickLook[]; picked: number | null }) {
  const material = useMemo(() => stickMaterial(), []);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <>
      <Furniture plan={plan} furnish={furnish} />
      {looks.map((look, i) => (
        <Pair key={i} look={look} at={plan.pegs[i]!} on={i === picked} material={material} />
      ))}
    </>
  );
}
