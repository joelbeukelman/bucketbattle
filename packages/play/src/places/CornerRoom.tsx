import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { stepAt, type Loop } from '@bb/audio';
import type { StopDef } from '@bb/schema';
import { reducedMotion } from '../battle/transition';
import { PropKit } from '../scene/props';
import { audio } from '../sound';
import type { RoomPlan } from './plan';
import { Furniture } from './RoomStage';

const [WALL, TIN, TIN_EDGE, SHELF, STEEL, STEEL_DARK, CREAM, INK, GREEN, YELLOW, RED, WOOD] = ['#ead9b4', '#332c2a', '#4a4240', '#3a312d', '#b9bcc0', '#80858c', '#f6efe0', '#2b2836', '#1f7a4f', '#f0b83a', '#c8323a', '#b98a5a'] as const;
const TILES = ['#c4714a', '#cb7c54', '#b96842', '#c4714a', '#d08a62', '#bf6d47'];
const PACKETS = ['#d8433a', '#f0b83a', '#2f7ab0', '#3f9a5a', '#e07a3a', '#f6efe0', '#7a4a8a', '#e58aa8', '#d8433a', '#f0b83a'];
const BOTTLES = ['#2f6a3a', '#7a3a24', '#e07a3a', '#2f5a9a', '#2f6a3a', '#c8323a'];

/**
 * After the user's photo of a corner bodega: a long glass case of cheese and ham with bottles along the floor in front of it, menu boards
 * above, black shelves full of packets either side, terracotta tiles with a few grey ones, and a dark tin ceiling with light panels and a fan.
 * No real brands, and the boards say nothing you can read.
 */
function furnish({ pegs, cell, counter, walls, rug }: RoomPlan) {
  const solid = new PropKit();
  const calm = new PropKit();
  const [west, east] = walls;
  const [xs, ys] = [pegs.map((p) => p[0]), pegs.map((p) => p[1])];
  const [left, right] = [Math.min(...xs) - cell[0] * 0.5, Math.max(...xs) + cell[0] * 0.5];
  const [low, high] = [Math.min(...ys) - cell[1] * 0.5, Math.max(...ys) + cell[1] * 0.5];
  const top = high + 1.05;
  const DEEP = 16;
  const [room, middle] = [east - west, (west + east) / 2];
  let seed = 23;
  const pick = (n: number) => (seed = (seed * 16807) % 2147483647) % n;

  // Tiles, with a grey patch where some were replaced.
  const T = 0.62;
  calm.box(room, 0.02, DEEP, '#8a5038', [middle, -0.03, DEEP / 2]);
  for (let i = 0; i < room / T; i++)
    for (let j = 0; j < DEEP / T; j++) {
      const grey = pick(11) === 0 || (j % 9 === 4 && i % 5 < 3 && pick(3) > 0);
      calm.box(Math.min(T, room - i * T) - 0.02, 0.02, T - 0.02, grey ? ['#6a655f', '#d9cdb6'][pick(2)]! : TILES[pick(TILES.length)]!, [west + i * T + Math.min(T, room - i * T) / 2, -0.02, (j + 0.5) * T]);
    }
  calm.box(room, top, 0.1, WALL, [middle, 0, -0.12]);
  for (const x of walls) calm.box(0.1, top, DEEP, WALL, [x, 0, DEEP / 2]);
  // The ceiling: pressed tin, light panels, a fan.
  calm.box(room, 0.05, DEEP, TIN, [middle, top, DEEP / 2]);
  for (let j = 1; j < DEEP / 0.8; j++) calm.box(room, 0.02, 0.05, TIN_EDGE, [middle, top - 0.02, j * 0.8]);
  for (let i = 1; i < room / 0.8; i++) calm.box(0.05, 0.02, DEEP, TIN_EDGE, [west + i * 0.8, top - 0.02, DEEP / 2]);
  for (const z of [1.2, 4.4]) calm.box(1.5, 0.03, 0.74, '#fff6e0', [middle, top - 0.05, z], undefined, 1.5);
  calm.box(room, 0.14, 0.08, INK, [middle, top - 0.14, -0.04]);
  calm.cyl(0.03, 0.03, 0.2, INK, [middle, top - 0.22, 2.8]);
  calm.cyl(0.13, 0.13, 0.1, INK, [middle, top - 0.3, 2.8], undefined, 12);
  for (let i = 0; i < 5; i++) calm.box(1.5, 0.02, 0.16, '#5a4030', [middle, top - 0.26, 2.8], [0.1, (i * Math.PI * 2) / 5 + 0.3, 0]);

  /** Shelves of packets, `w` wide, from `y` up, front to the room. */
  const packets = (k: PropKit, x: number, y: number, w: number, rows: number) => {
    const H = 0.36;
    k.box(w, rows * H, 0.03, SHELF, [x, y, 0.02]);
    for (const s of [-1, 1]) k.box(0.04, rows * H + 0.03, 0.26, SHELF, [x + (s * w) / 2, y, 0.13]);
    for (let r = 0; r <= rows; r++) k.box(w, 0.03, 0.26, SHELF, [x, y + r * H, 0.13]);
    for (let r = 0; r < rows; r++) {
      k.box(w, 0.045, 0.012, YELLOW, [x, y + r * H - 0.008, 0.265]);
      for (let at = 0.05; at < w - 0.14; ) {
        const [wide, color, same] = [0.11 + pick(3) * 0.03, PACKETS[pick(PACKETS.length)]!, 1 + pick(3)];
        const tall = 0.18 + pick(4) * 0.035;
        for (let i = 0; i < same && at < w - wide; i++, at += wide + 0.012) {
          k.box(wide, tall, 0.12, color, [x - w / 2 + at + wide / 2, y + r * H + 0.03, 0.16]);
          k.box(wide * 0.6, tall * 0.3, 0.01, color === CREAM ? RED : CREAM, [x - w / 2 + at + wide / 2, y + r * H + 0.03 + tall * 0.4, 0.226]);
        }
      }
    }
  };
  for (const [x, facing] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, facing);
    for (let i = 0; i < 9; i++) packets(calm, (facing > 0 ? -1 : 1) * (1.2 + i * 1.24), 0.06, 1.2, Math.floor((top - 0.5) / 0.36));
  }
  calm.at(0, 0, 0);

  // Menu boards along the top: black, rows of yellow, a red heading and a picture of lunch.
  const boards = Math.max(2, Math.round(room / 1.15));
  for (let i = 0; i < boards; i++) {
    const [w, x] = [room / boards, west + ((i + 0.5) * room) / boards];
    const y = high + 0.08;
    calm.box(w - 0.06, 0.76, 0.05, STEEL_DARK, [x, y, -0.05]);
    calm.box(w - 0.12, 0.7, 0.02, '#26211f', [x, y + 0.03, -0.015]);
    calm.box(w * 0.5, 0.08, 0.012, i % 2 ? YELLOW : RED, [x - w * 0.13, y + 0.58, 0]);
    for (let r = 0; r < 6; r++) {
      calm.box(w * (0.34 + pick(4) * 0.04), 0.03, 0.012, YELLOW, [x - w * 0.2 + pick(3) * 0.01, y + 0.48 - r * 0.078, 0]);
      calm.box(w * 0.1, 0.03, 0.012, CREAM, [x + w * 0.16, y + 0.48 - r * 0.078, 0]);
    }
    const [bx, by] = [x + w * 0.33, y + 0.5];
    if (i % 2) for (const [dy, c, r] of [[0.05, '#d99a4a', 0.09], [0.01, RED, 0.095], [-0.02, '#7aa84a', 0.1], [-0.06, '#d99a4a', 0.09]] as const) calm.box(r * 2, 0.045, 0.02, c, [bx, by + dy, 0.005]);
    else calm.add(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 3).rotateX(Math.PI / 2), YELLOW, [bx, by + 0.02, 0.005]);
  }

  // Dark shelves behind the things, lit from above so they stand out.
  calm.box(right - left, high - low, 0.02, '#f4e4bd', [(left + right) / 2, low, -0.06]);
  for (const y of new Set(ys)) {
    calm.box(right - left, 0.04, 0.34, SHELF, [(left + right) / 2, y - 0.31, 0.1]);
    calm.box(right - left, 0.05, 0.012, YELLOW, [(left + right) / 2, y - 0.316, 0.275]);
  }
  for (const x of [left, right]) calm.box(0.04, high - low, 0.34, SHELF, [x, low, 0.1]);
  // Under and beside them, more of the shop.
  if (low < 1.5) packets(calm, (left + right) / 2, 0.06, right - left, 2);
  for (const [from, to] of [[west + 0.32, left - 0.06], [right + 0.06, east - 0.32]] as const) if (to - from > 0.7) packets(calm, (from + to) / 2, 0.06, to - from, Math.floor((high - 0.1) / 0.36));
  if (low > 1.5) packets(calm, middle, 0.06, room - 0.7, Math.floor((low - 0.5) / 0.36));

  // The case: steel round a lit window of cheese, ham and salad.
  const { x, width: w } = counter;
  solid.box(w, 0.2, 0.42, STEEL_DARK, [x, 0, 0.88]);
  solid.box(w, 0.6, 0.3, STEEL, [x, 0.2, 0.82]);
  solid.box(w - 0.08, 0.48, 0.02, '#fff0cc', [x, 0.26, 0.975], undefined, 0.95);
  for (const y of [0.24, 0.5]) solid.box(w - 0.06, 0.02, 0.13, STEEL, [x, y, 1.04]);
  const inside = ['#f0c65a', '#d98a8a', '#f6efe0', '#a8432f', '#e8a63a', '#7aa84a', '#e58a7a'];
  for (const [r, y] of [0.26, 0.52].entries())
    for (let i = 0; i < 7; i++) {
      const at = x - w / 2 + 0.12 + (i * (w - 0.24)) / 6;
      const color = inside[(i * 3 + r * 2) % inside.length]!;
      if ((i + r) % 3) solid.box(0.13, 0.1 + ((i * 5) % 3) * 0.02, 0.1, color, [at, y, 1.04], [0, (i % 3) * 0.2 - 0.2, 0]);
      else solid.add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10).rotateX(Math.PI / 2), color, [at, y + 0.06, 1.04]);
    }
  for (const s of [-1, 1]) solid.box(0.05, 0.64, 0.42, STEEL, [x + s * (w / 2 - 0.02), 0.2, 0.9]);
  solid.box(w, 0.03, 0.03, STEEL, [x, 0.77, 1.1]);
  // Light on the glass.
  for (const s of [-0.24, -0.16]) solid.box(0.03, 0.5, 0.008, '#ffffff', [x + s * w, 0.25, 1.115], [0, 0, -0.32]);
  solid.box(w + 0.1, 0.06, 0.46, STEEL, [x, 0.84, 0.88]);
  // Paper towels, a jar of sweets.
  const end = x - w / 2 + 0.16;
  solid.cyl(0.075, 0.075, 0.27, CREAM, [end, 0.9, 0.86], undefined, 14);
  solid.cyl(0.07, 0.07, 0.16, '#d9e6e0', [end + 0.2, 0.9, 0.94], undefined, 12);
  for (let i = 0; i < 6; i++) solid.blob(0.032, PACKETS[i]!, [end + 0.2 + Math.cos(i * 1.1) * 0.052, 0.95 + (i % 3) * 0.035, 0.94 + Math.sin(i * 1.1) * 0.052]);
  solid.cyl(0.075, 0.075, 0.03, RED, [end + 0.2, 1.06, 0.94], undefined, 12);
  // Bottles on the floor in front of it.
  for (let i = 0; i < Math.floor(w / 0.115); i++) {
    const at = x - w / 2 + 0.08 + i * 0.115;
    const c = BOTTLES[pick(BOTTLES.length)]!;
    solid.cyl(0.045, 0.05, 0.2, c, [at, 0, 1.2], undefined, 8);
    solid.cyl(0.018, 0.04, 0.07, c, [at, 0.2, 1.2], undefined, 8);
    solid.cyl(0.02, 0.02, 0.03, i % 3 ? CREAM : RED, [at, 0.27, 1.2], undefined, 8);
    solid.cyl(0.051, 0.051, 0.07, i % 2 ? CREAM : YELLOW, [at, 0.07, 1.2], undefined, 8);
  }

  // Fruit out in the aisle and a stack of white boxes nobody has put away.
  const [rx, rz] = rug;
  for (const s of [-1, 1]) {
    solid.at(rx + s * 0.46, 0, rz, s * -0.1);
    solid.box(0.8, 0.34, 0.6, WOOD, [0, 0, 0]);
    for (let i = 0; i < 3; i++) solid.box(0.82, 0.07, 0.62, '#a0703f', [0, 0.03 + i * 0.115, 0]);
    for (let i = 0; i < 20; i++) solid.blob(0.092, (s > 0 ? [RED, '#d8503a'] : ['#e8862e', '#f0a03a'])[i % 2]!, [-0.3 + (i % 5) * 0.15, 0.37 + ((i * 7) % 3) * 0.02, -0.2 + Math.floor(i / 5) * 0.135], [i, i * 2, 0]);
  }
  solid.at(rx + 1.15, 0, rz + 0.4, 0.3);
  for (let i = 0; i < 4; i++) solid.box(0.5, 0.2, 0.5, i % 2 ? '#ece6da' : CREAM, [(i % 2) * 0.02, i * 0.205, 0], [0, i * 0.05, 0]);
  solid.at(0, 0, 0);

  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
}

/** Everything you can play, standing on y = 0. `part` is the bit that moves when it sounds. */
const THINGS: Record<string, { body: (k: PropKit) => void; part?: { at: [number, number, number]; swing: [number, number, number]; draw: (k: PropKit) => void } }> = {
  register: {
    body(k) {
      k.box(0.5, 0.13, 0.32, '#7a2c34', [0, 0, 0]);
      k.box(0.44, 0.2, 0.24, RED, [0, 0.13, -0.03]);
      k.box(0.44, 0.17, 0.04, '#e0574a', [0, 0.14, 0.11], [-0.6, 0, 0]);
      for (let i = 0; i < 12; i++) k.box(0.055, 0.035, 0.03, i % 4 === 3 ? YELLOW : CREAM, [-0.13 + (i % 4) * 0.085, 0.165 + Math.floor(i / 4) * 0.05, 0.135 - Math.floor(i / 4) * 0.034], [-0.6, 0, 0]);
      k.box(0.3, 0.15, 0.08, '#e6b64a', [0, 0.33, -0.05]);
      k.box(0.24, 0.09, 0.01, '#26332a', [0, 0.36, -0.006]);
    },
    part: {
      at: [0, 0.02, 0.16],
      swing: [0, 0, 0.13],
      draw(k) {
        k.box(0.44, 0.09, 0.05, '#e6b64a', [0, 0, 0]);
        k.box(0.12, 0.025, 0.03, INK, [0, 0.035, 0.03]);
      },
    },
  },
  bell: {
    body(k) {
      k.cyl(0.22, 0.24, 0.05, INK, [0, 0, 0], undefined, 18);
      k.add(new THREE.SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#e6b64a', [0, 0.06, 0]);
      k.cyl(0.205, 0.205, 0.03, '#c99a34', [0, 0.05, 0], undefined, 18);
    },
    part: {
      at: [0, 0.26, 0],
      swing: [0, -0.035, 0],
      draw(k) {
        k.cyl(0.02, 0.02, 0.06, INK, [0, -0.02, 0]);
        k.cyl(0.045, 0.05, 0.03, '#f0d080', [0, 0.03, 0], undefined, 10);
      },
    },
  },
  slicer: {
    body(k) {
      k.box(0.5, 0.07, 0.32, STEEL, [0, 0, 0]);
      k.box(0.1, 0.2, 0.12, STEEL_DARK, [0.14, 0.07, -0.08]);
      k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 24).rotateX(Math.PI / 2), '#eef1f4', [0.08, 0.29, 0]);
      k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16).rotateX(Math.PI / 2), RED, [0.08, 0.29, 0.004]);
    },
    part: {
      at: [-0.1, 0.07, 0.07],
      swing: [0.17, 0, 0],
      draw(k) {
        k.box(0.24, 0.03, 0.18, STEEL_DARK, [0, 0, 0]);
        k.add(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 12).rotateZ(Math.PI / 2), '#e58a7a', [0, 0.115, 0]);
        k.add(new THREE.CylinderGeometry(0.087, 0.087, 0.02, 12).rotateZ(Math.PI / 2), '#f3c0b0', [0.1, 0.115, 0]);
        k.cyl(0.018, 0.018, 0.1, INK, [-0.09, 0.19, 0]);
      },
    },
  },
  fridge: {
    body(k) {
      k.box(0.44, 0.6, 0.26, GREEN, [0, 0, -0.03]);
      k.box(0.36, 0.44, 0.01, '#dff0ea', [0, 0.05, 0.104], undefined, 0.98);
      for (let i = 0; i < 8; i++) k.cyl(0.032, 0.036, 0.15, BOTTLES[(i * 2 + 1) % 6]!, [-0.12 + (i % 4) * 0.08, 0.06 + Math.floor(i / 4) * 0.22, 0.13], undefined, 8);
      for (const y of [0.05, 0.27]) k.box(0.36, 0.015, 0.05, STEEL, [0, y, 0.12]);
      k.box(0.36, 0.07, 0.01, CREAM, [0, 0.515, 0.104]);
    },
    part: {
      at: [-0.2, 0.03, 0.17],
      swing: [0, 0, 0],
      draw(k) {
        for (const y of [0, 0.44]) k.box(0.4, 0.035, 0.025, CREAM, [0.2, y, 0]);
        for (const x of [0.018, 0.382]) k.box(0.036, 0.47, 0.025, CREAM, [x, 0, 0]);
        k.box(0.025, 0.2, 0.04, INK, [0.36, 0.14, 0.025]);
      },
    },
  },
  can: {
    body(k) {
      k.cyl(0.17, 0.17, 0.42, STEEL, [0, 0, 0], undefined, 20);
      k.cyl(0.175, 0.175, 0.32, '#2f7ab0', [0, 0.05, 0], undefined, 20);
      k.cyl(0.178, 0.178, 0.1, CREAM, [0, 0.17, 0], undefined, 20);
      for (let i = 0; i < 3; i++) k.add(new THREE.SphereGeometry(0.036, 8, 6).scale(1, 1.4, 0.4), '#a8432f', [-0.075 + i * 0.075, 0.22, 0.175 - Math.abs(i - 1) * 0.015], [0, 0, 0.5]);
      k.cyl(0.176, 0.176, 0.02, '#dfe2e6', [0, 0.41, 0], undefined, 20);
    },
  },
  bag: {
    body(k) {
      k.box(0.34, 0.4, 0.2, '#c99a62', [0, 0, 0]);
      k.box(0.02, 0.4, 0.202, '#b5864f', [-0.05, 0, 0]);
      for (let i = 0; i < 6; i++) k.add(new THREE.ConeGeometry(0.04, 0.05, 4), '#c99a62', [-0.14 + i * 0.056, 0.42, 0.08]);
      k.cyl(0.05, 0.055, 0.5, '#e0b060', [0.07, 0.13, -0.02], [0, 0, -0.16], 9);
      for (let i = 0; i < 3; i++) k.box(0.08, 0.015, 0.02, '#f0d090', [0.1 + i * 0.013, 0.46 + i * 0.055, 0.03], [0, 0, 0.4]);
      for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.035, 0.2, 5), i % 2 ? '#4f8a3f' : '#6aa84f', [-0.11 + i * 0.025, 0.47, -0.01], [0, 0, 0.3 - i * 0.14]);
      k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 16).rotateX(Math.PI / 2), GREEN, [0.02, 0.2, 0.102]);
    },
  },
};

const built = (draw: (k: PropKit) => void) => {
  const k = new PropKit();
  draw(k);
  const { lit, glow } = k.build();
  // Only some have anything that shines.
  return { lit, glow: glow.attributes.position ? glow : (glow.dispose(), null) };
};

/** One thing on its shelf. It jumps each time it sounds, in the bar or under your finger. */
function Thing({ id, at, hits }: { id: string; at: [number, number]; hits: { current: Record<string, number> } }) {
  const { body, moving, part } = useMemo(() => {
    const { body, part } = THINGS[id]!;
    return { body: built(body), moving: part && built(part.draw), part };
  }, [id]);
  useEffect(() => () => [body, moving].forEach((g) => (g?.lit.dispose(), g?.glow?.dispose())), [body, moving]);
  const all = useRef<THREE.Group>(null!);
  const bit = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const age = (performance.now() - (hits.current[id] ?? -1e6)) / 1000;
    const k = age > 0.6 ? 0 : Math.exp(-age * 7);
    const still = reducedMotion();
    all.current.scale.set(1 + k * (still ? 0.03 : 0.07), 1 + k * (still ? 0.03 : 0.12) * Math.cos(age * 26), 1);
    all.current.rotation.z = still ? 0 : k * 0.09 * Math.sin(age * 30);
    if (!bit.current || !part) return;
    const [x, y, z] = part.at;
    const [sx, sy, sz] = part.swing;
    bit.current.position.set(x + sx * k, y + sy * k, z + sz * k);
    // The fridge door swings open and thunks shut.
    if (id === 'fridge') bit.current.rotation.y = -k * 0.9;
  });
  return (
    <group position={[at[0], at[1] - 0.27, 0.11]}>
      <group ref={all}>
        <mesh geometry={body.lit}>
          <meshStandardMaterial vertexColors flatShading roughness={0.65} />
        </mesh>
        {body.glow && (
          <mesh geometry={body.glow}>
            <meshBasicMaterial vertexColors />
          </mesh>
        )}
        {moving && (
          <mesh ref={bit} geometry={moving.lit} position={part!.at}>
            <meshStandardMaterial vertexColors flatShading roughness={0.65} />
          </mesh>
        )}
      </group>
    </group>
  );
}

/** Asleep on the glass, except for the tail, which keeps time. */
function Cat({ x, loop }: { x: number; loop: Loop }) {
  const { body, tail } = useMemo(
    () => ({
      body: built((k) => {
        k.add(new THREE.SphereGeometry(0.13, 12, 8).scale(1.45, 0.72, 0.9), INK, [0, 0.085, 0]);
        k.add(new THREE.SphereGeometry(0.085, 10, 8), INK, [-0.17, 0.12, 0.05]);
        for (const s of [-1, 1]) {
          k.add(new THREE.ConeGeometry(0.03, 0.07, 4), INK, [-0.17 + s * 0.045, 0.205, 0.04]);
          k.box(0.035, 0.01, 0.01, YELLOW, [-0.17 + s * 0.034, 0.125, 0.133]);
        }
        k.box(0.018, 0.014, 0.01, '#e58aa8', [-0.17, 0.1, 0.137]);
      }),
      tail: built((k) => {
        for (let i = 0; i < 5; i++) k.add(new THREE.SphereGeometry(0.032 - i * 0.002, 7, 6).scale(1, 1.5, 1), INK, [Math.sin(i * 0.5) * 0.03, -i * 0.058, 0]);
      }),
    }),
    [],
  );
  useEffect(() => () => [body, tail].forEach((g) => g.lit.dispose()), [body, tail]);
  const ref = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    // One swing a beat, turning on it.
    ref.current.rotation.z = Math.cos((audio.now() / loop.step / 2) * Math.PI) * (reducedMotion() ? 0.12 : 0.5);
  });
  return (
    <group position={[x, 0.9, 0.96]}>
      <mesh geometry={body.lit} castShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
      <mesh ref={ref} geometry={tail.lit} position={[0.14, 0.03, 0.15]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} />
      </mesh>
    </group>
  );
}

/** The corner store. Once you have left a beat (`quiet`), the white speaker is gone and only its pale square is left on the wall. */
export function CornerRoom({ plan, stop, loop, quiet, picked }: { plan: RoomPlan; stop: StopDef; loop: Loop; quiet: boolean; /** The last thing you tapped; a new object each time. */ picked: { id: string } | null }) {
  const { counter, pegs, cell } = plan;
  const tallRoom = Math.min(...pegs.map((p) => p[1])) > 2;
  /** When each thing last sounded. */
  const hits = useRef<Record<string, number>>({});
  const last = useRef(-1);
  useEffect(() => {
    if (picked) hits.current[picked.id] = performance.now();
  }, [picked]);
  useFrame(() => {
    const now = stepAt(loop, audio.now());
    if (now === last.current) return;
    last.current = now;
    const sound = loop.sounds[now % loop.sounds.length];
    const thing = sound && stop.things.find((t) => t.sound === sound);
    if (thing) hits.current[thing.id] = performance.now();
  });
  const speaker = useMemo(
    () =>
      built((k) => {
        // The clean patch behind it shows on the bare wall only.
        if (tallRoom) k.box(0.3, 0.42, 0.03, '#f6e7c0', [0, 0, 0]);
        if (quiet) return;
        k.box(0.26, 0.38, 0.16, '#f4f6f8', [0, 0.02, 0.09]);
        k.add(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 20).rotateX(Math.PI / 2), '#cfd6dd', [0, 0.14, 0.175]);
        k.add(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 16).rotateX(Math.PI / 2), '#aeb8c2', [0, 0.31, 0.175]);
        // Its plug, pulled.
        k.box(0.012, 0.3, 0.012, '#f4f6f8', [0.06, -0.28, 0.05], [0, 0, 0.08]);
        k.box(0.04, 0.05, 0.03, '#f4f6f8', [0.075, -0.32, 0.05]);
      }),
    [quiet, tallRoom],
  );
  useEffect(() => () => speaker.lit.dispose(), [speaker]);
  return (
    <>
      <Furniture plan={plan} furnish={furnish} />
      {stop.things.map(({ id }, i) => (
        <Thing key={id} id={id} at={pegs[i]!} hits={hits} />
      ))}
      <Cat x={counter.x + counter.width / 2 - 0.26} loop={loop} />
      {speaker.lit.attributes.position && <mesh geometry={speaker.lit} position={tallRoom ? [Math.max(...pegs.map((p) => p[0])) - cell[0] * 0.1, 1.5, 0.3] : [counter.x - 0.2, 2.1, 0.3]}>
        <meshStandardMaterial vertexColors flatShading roughness={0.7} />
      </mesh>}
    </>
  );
}
