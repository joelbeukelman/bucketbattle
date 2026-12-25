import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import { RoomKit } from './craft';
import type { PropKit } from '../../scene/props';
import { counter, measure, model, picture, shell, shelves, type StopSet } from './kit';

const [CREAM, RED, NAVY, BRASS, WOOD, WOOD_DARK, CHROME, INK, MIRROR, GREEN] = ['#f6efe0', '#b8323c', '#2a3f66', '#e6b64a', '#8a5234', '#5f3624', '#c9ced6', '#2b2836', '#bfdfe4', '#2f6f5a'] as const;
const TONICS = ['#4fb8a8', '#d8433a', '#f0c75a', '#3d5f9a', '#e07a3a', '#7a4a8a'];

/** A barber's chair with its back to the wall. */
function chair(k: PropKit, x: number, z: number, turn: number) {
  k.at(x, 0, z, turn);
  k.cyl(0.3, 0.33, 0.06, CHROME, [0, 0, 0], undefined, 18);
  k.cyl(0.07, 0.07, 0.36, CHROME, [0, 0.05, 0], undefined, 10);
  k.box(0.62, 0.15, 0.56, RED, [0, 0.4, 0]);
  k.box(0.58, 0.72, 0.13, RED, [0, 0.52, -0.27], [-0.12, 0, 0]);
  k.box(0.32, 0.18, 0.11, RED, [0, 1.26, -0.36], [-0.12, 0, 0]);
  for (const s of [-1, 1]) {
    k.box(0.09, 0.07, 0.5, CREAM, [s * 0.36, 0.72, 0]);
    k.box(0.05, 0.2, 0.05, CHROME, [s * 0.36, 0.53, 0.14]);
  }
  k.box(0.44, 0.04, 0.2, CHROME, [0, 0.16, 0.44], [0.3, 0, 0]);
  k.at(0, 0, 0);
}

/** Checked floor, wooden panels, a wall of mirrors and tonics, red chairs. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, left, high, room, middle, tall } = m;
  shell(calm, m, { wall: '#e8cfa0', side: '#d9b888', ceiling: '#f3e6cb', trim: WOOD_DARK, grout: '#8d8676', tile: (i, j) => ((i + j) % 2 ? CREAM : '#33313d'), tiles: 0.56 });
  // Panelling to waist height.
  calm.box(room, 1.1, 0.05, GREEN, [middle, 0, -0.06]);
  calm.box(room, 0.06, 0.08, BRASS, [middle, 1.1, -0.04]);
  for (let i = 0; i < room / 0.5; i++) calm.box(0.36, 0.78, 0.02, '#3a806a', [west + 0.25 + i * 0.5, 0.16, -0.03]);
  shelves(calm, m, { back: '#fff0cf', wood: WOOD_DARK, edge: BRASS });

  // Down both sides: mirrors with bulbs round them, and a ledge of bottles under each.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    calm.box(16, 1.1, 0.04, GREEN, [s * 8, 0, 0.02]);
    for (let i = 0; i < 6; i++) {
      const at = s * (1.25 + i * 1.5);
      calm.box(1.05, 1.35, 0.05, WOOD, [at, 1.42, 0.02]);
      calm.box(0.9, 1.2, 0.02, MIRROR, [at, 1.495, 0.05]);
      calm.box(0.1, 1.1, 0.008, '#e8f6f8', [at - 0.18, 1.53, 0.063], [0, 0, -0.22]);
      for (let b = 0; b < 5; b++) calm.add(new THREE.SphereGeometry(0.045, 8, 6), '#fff0c0', [at - 0.4 + b * 0.2, 2.83, 0.09], undefined, 1.5);
      calm.box(1.15, 0.06, 0.3, WOOD_DARK, [at, 1.16, 0.15]);
      for (let b = 0; b < 5; b++) calm.cyl(0.045, 0.05, 0.16 + (b % 3) * 0.05, TONICS[(i + b) % 6]!, [at - 0.38 + b * 0.19, 1.22, 0.16], undefined, 8);
      if (i % 2 === 0) picture(calm, at, 3.1, 0.7, 0.5, WOOD, CREAM, [[0, 0.2, 0.5, 0.6, [RED, NAVY, GREEN][(i / 2) % 3]!]], 0.03);
    }
  }
  calm.at(0, 0, 0);

  // On the back wall: a mirror, a photo of everybody with one face missing, and rows of tonics.
  const mx = tall ? plan.counter.x : Math.max(left - 1.15, west + 1);
  const my = tall ? 1.24 : 1.5;
  if (!tall) {
    calm.box(1.9, 1.16, 0.05, WOOD, [mx, my, -0.05]);
    calm.box(1.76, 1.02, 0.02, MIRROR, [mx, my + 0.07, -0.02]);
    for (const d of [-0.5, -0.38]) calm.box(0.07, 0.95, 0.008, '#e8f6f8', [mx + d, my + 0.1, -0.006], [0, 0, -0.2]);
    for (let b = 0; b < 9; b++) calm.add(new THREE.SphereGeometry(0.05, 8, 6), '#fff0c0', [mx - 0.8 + b * 0.2, my + 1.22, 0.02], undefined, 1.5);
  }
  const px = tall ? 0.55 : mx + 0.42;
  const py = tall ? 1.42 : my + 0.42;
  calm.box(0.74, 0.48, 0.03, BRASS, [px, py, tall ? -0.03 : 0]);
  calm.box(0.66, 0.4, 0.012, '#d9c49a', [px, py + 0.04, tall ? -0.01 : 0.02]);
  for (let i = 0; i < 6; i++) {
    const gone = i === 4;
    const at = px - 0.25 + i * 0.1;
    calm.box(0.075, 0.14, 0.01, gone ? '#c4ae84' : [RED, NAVY, GREEN, '#d98a45', INK, '#7a4a8a'][i]!, [at, py + 0.07, tall ? 0 : 0.03]);
    calm.add(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10).rotateX(Math.PI / 2), gone ? '#c4ae84' : ['#6b4128', '#c08a5e', '#4e2f20', '#e0b48e', INK, '#a86f48'][i]!, [at, py + 0.255, tall ? 0.002 : 0.032]);
  }
  for (const x of tall ? [middle - 0.75, middle + 0.75] : [left + 0.6, left + 1.9]) picture(calm, x, high + 0.18, 0.95, 0.62, WOOD_DARK, x === middle - 0.75 || x === left + 0.6 ? RED : NAVY, [[-0.2, 0.62, 0.45, 0.12, CREAM], [-0.2, 0.38, 0.45, 0.08, BRASS], [-0.2, 0.2, 0.45, 0.08, BRASS], [0.28, 0.2, 0.2, 0.6, CREAM]]);

  // Hooks by the shelves: a gown, a cap, and a strop.
  const hx = tall ? plan.counter.x - 0.42 : left - 0.28;
  const hy = tall ? 1.95 : 1.95;
  calm.box(tall ? 0.6 : 0.34, 0.07, 0.03, WOOD_DARK, [hx, hy, -0.04]);
  for (const [i, dx] of (tall ? [-0.2, 0.05, 0.22] : [-0.1, 0.1]).entries()) {
    calm.box(0.03, 0.07, 0.09, BRASS, [hx + dx, hy - 0.01, 0]);
    if (i === 0) for (let f = 0; f < 4; f++) calm.box(0.055, 0.62 - (f % 2) * 0.04, 0.05, f % 2 ? '#24365a' : NAVY, [hx + dx - 0.075 + f * 0.05, hy - 0.6 + (f % 2) * 0.04, -0.01], [0, 0, (f - 1.5) * -0.05]);
    else calm.box(0.06, 0.42, 0.02, '#7a4a30', [hx + dx, hy - 0.42, 0.02]);
  }
  counter(solid, plan, { body: WOOD, panel: WOOD_DARK, top: CREAM });
  // Brass handles, a towel over a rail, and the till's little drawer.
  for (let i = 0; i < 3; i++) solid.box(0.12, 0.025, 0.03, BRASS, [plan.counter.x + (i - 1) * (plan.counter.width / 3), 0.58, 1.13]);
  for (let i = 0; i < 5; i++) solid.box(0.05, 0.3, 0.02, i % 2 ? RED : CREAM, [plan.counter.x - plan.counter.width / 2 + 0.12 + i * 0.05, 0.42, 1.145]);
  solid.box(0.3, 0.025, 0.05, BRASS, [plan.counter.x - plan.counter.width / 2 + 0.22, 0.72, 1.14]);
  // Clippers, with their cord.
  solid.box(0.075, 0.06, 0.2, INK, [plan.counter.x + 0.05, 0.9, 0.95], [0, 0.6, 0]);
  solid.box(0.07, 0.035, 0.05, CHROME, [plan.counter.x + 0.13, 0.905, 1.06], [0, 0.6, 0]);
  solid.add(new THREE.TorusGeometry(0.07, 0.011, 5, 14).rotateX(Math.PI / 2), INK, [plan.counter.x - 0.09, 0.912, 0.86]);
  // On it: a jar of blue with combs in it, a folded towel.
  const { x, width: w } = plan.counter;
  solid.cyl(0.075, 0.075, 0.24, '#5fb0dc', [x - w / 2 + 0.16, 0.9, 0.9], undefined, 14);
  solid.cyl(0.08, 0.08, 0.03, CHROME, [x - w / 2 + 0.16, 1.13, 0.9], undefined, 14);
  for (const i of [-1, 0, 1]) solid.box(0.022, 0.2, 0.012, INK, [x - w / 2 + 0.16 + i * 0.035, 1.12, 0.9], [0, 0, i * -0.12]);
  solid.box(0.28, 0.07, 0.2, CREAM, [x + w / 2 - 0.2, 0.9, 0.9]);
  solid.box(0.28, 0.06, 0.2, RED, [x + w / 2 - 0.2, 0.97, 0.9]);
  // Chairs waiting out in the room, where there is room.
  const [rx, rz] = plan.rug;
  if (!tall) for (const s of [-1, 1]) chair(solid, rx + 0.45 + s * 0.85, rz + 1.1, s * -0.35);
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

const things: StopSet['things'] = {
  comb: {
    body(k) {
      k.cyl(0.1, 0.13, 0.05, BRASS, [0, 0, 0], undefined, 12);
    },
    part: {
      at: [0, 0.04, 0.02],
      turn: [0, 0, 0.28],
      draw(k) {
        k.box(0.13, 0.62, 0.05, NAVY, [-0.09, 0, 0]);
        for (let i = 0; i < 13; i++) k.box(0.19, 0.022, 0.035, NAVY, [0.06, 0.035 + i * 0.045, 0]);
        k.box(0.05, 0.2, 0.01, BRASS, [-0.09, 0.2, 0.03]);
      },
    },
  },
  scissors: {
    body(k) {
      k.cyl(0.1, 0.13, 0.05, BRASS, [0, 0, 0], undefined, 12);
      k.at(0, 0.24, 0, 0);
      k.add(new THREE.TorusGeometry(0.075, 0.024, 6, 16), RED, [-0.1, -0.1, 0]);
      k.box(0.05, 0.42, 0.03, '#8e9aa6', [0.02, -0.03, 0], [0, 0, -0.2]);
      k.box(0.012, 0.38, 0.034, '#dfe4ea', [0.035, -0.01, 0], [0, 0, -0.2]);
      k.at(0, 0, 0);
    },
    part: {
      at: [0, 0.3, 0.035],
      turn: [0, 0, -0.42],
      draw(k) {
        k.add(new THREE.TorusGeometry(0.075, 0.024, 6, 16), RED, [0.11, -0.16, 0]);
        k.box(0.05, 0.44, 0.03, '#8e9aa6', [0.02, -0.08, 0], [0, 0, 0.2]);
        k.add(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 8).rotateX(Math.PI / 2), BRASS, [0, 0, 0.02]);
      },
    },
  },
  spray: {
    body(k) {
      k.cyl(0.13, 0.15, 0.34, '#58b8d8', [0, 0, 0], undefined, 16);
      k.cyl(0.152, 0.152, 0.14, CREAM, [0, 0.08, 0], undefined, 16);
      k.cyl(0.05, 0.12, 0.09, '#58b8d8', [0, 0.34, 0], undefined, 16);
      k.box(0.09, 0.1, 0.09, RED, [0, 0.42, 0]);
      k.box(0.22, 0.07, 0.08, RED, [-0.06, 0.5, 0]);
    },
    part: {
      at: [0.03, 0.5, 0],
      turn: [0, 0, 0.5],
      draw(k) {
        k.box(0.035, 0.15, 0.05, INK, [-0.12, -0.14, 0.01], [0, 0, 0.35]);
      },
    },
  },
};

/** The pole. It turns in time once the shop has its rhythm back. */
const Extra: StopSet['Extra'] = ({ plan: { counter: { x, width }, you, pegs }, done, step }) => {
  const made = useMemo(
    () => ({
      frame: model((k) => {
        for (const y of [0, 1.02]) k.cyl(0.13, 0.13, 0.09, BRASS, [0, y, 0], undefined, 16);
        k.add(new THREE.SphereGeometry(0.09, 12, 8), BRASS, [0, 1.17, 0]);
        k.box(0.08, 0.08, 0.2, BRASS, [0, 0.5, -0.12]);
      }),
      stripes: model((k) => {
        k.cyl(0.095, 0.095, 0.94, CREAM, [0, 0.08, 0], undefined, 16);
        for (let i = 0; i < 40; i++) {
          const a = i * 0.52;
          k.box(0.055, 0.07, 0.012, Math.floor(i / 2) % 2 ? RED : NAVY, [Math.sin(a) * 0.095, 0.1 + i * 0.0215, Math.cos(a) * 0.095], [0, a, 0]);
        }
      }),
    }),
    [],
  );
  useEffect(() => () => [made.frame, made.stripes].forEach((g) => g.lit.dispose()), [made]);
  const turning = useRef<THREE.Mesh>(null!);
  useFrame((_, dt) => {
    // Slow until the shop has its rhythm back; then half a turn a bar.
    if (!reducedMotion()) turning.current.rotation.y += Math.min(dt, 0.1) * (done ? Math.PI / (step * 8) : 0.25);
  });
  // On the wall between the two of you.
  const low = pegs[0]![1] > 2;
  const at = you[0] > x ? x + width / 2 + 0.12 : x + width / 2 + 0.24;
  return (
    <group position={[at, low ? 1.26 : 1.36, 0.24]} scale={low ? 0.56 : 0.85}>
      <mesh geometry={made.frame.lit}>
        <meshStandardMaterial vertexColors flatShading roughness={0.4} />
      </mesh>
      <mesh ref={turning} geometry={made.stripes.lit}>
        <meshStandardMaterial vertexColors roughness={0.5} />
      </mesh>
    </group>
  );
};

export const barbershop: StopSet = { furnish, things, Extra };
