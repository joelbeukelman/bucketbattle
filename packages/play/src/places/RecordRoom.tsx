import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../battle/transition';
import { RECORDS } from '../radio/stations';
import { RoomKit } from './sets/craft';
import { coverOf } from './covers';
import type { RoomPlan } from './plan';
import { Furniture } from './RoomStage';

/** How wide a sleeve on the wall is, in metres. Bigger than life, to read it from the door. */
const SLEEVE = 0.62;
const [PLASTER, TRIM, CARPET, CEILING, PINE, PINE_DARK, RACK, CREAM, INK, BRASS, PLUM, TEAL] = ['#e9dfca', '#a8323a', '#77707a', '#e6dfd0', '#c98544', '#9a5f30', '#5a4636', '#f6efe0', '#2b2836', '#e6b64a', '#6a3a5e', '#2f6f70'] as const;
/** Spines and sleeves seen from the side. */
const PAPER = ['#f2ead8', '#e4d8bf', '#c9563f', '#2f6f9a', '#e0b060', '#3f8a6a', '#d9d2c4', '#8a4f2c', '#6a5a8a', '#f2ead8', '#2b3a4a', '#d98fa8'];

/** Sleeves at the front of a bin, seen whole. */
const SHELF = ['#c9563f', '#2f6f9a', '#e0b060', '#3f8a6a', '#6a5a8a'];

/**
 * After the user's photo of a record shop: a narrow aisle between pine bins full of sleeves with hand-lettered dividers, racks of tapes
 * above them, posters up to a red ceiling edge, grey carpet and one tube light. Nothing on the walls is a real record or band.
 */
function furnish({ pegs, cell, counter, walls, rug }: RoomPlan) {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const [west, east] = walls;
  const [xs, ys] = [pegs.map((p) => p[0]), pegs.map((p) => p[1])];
  const [left, right] = [Math.min(...xs) - cell[0] * 0.5, Math.max(...xs) + cell[0] * 0.5];
  const [low, high] = [Math.min(...ys) - cell[1] * 0.5, Math.max(...ys) + cell[1] * 0.5];
  const top = high + 1.05;
  const DEEP = 16;
  const [room, middle] = [east - west, (west + east) / 2];
  /** The same shop every time you come in. */
  let seed = 11;
  const pick = (n: number) => (seed = (seed * 16807) % 2147483647) % n;

  calm.box(room, 0.02, DEEP, CARPET, [middle, -0.02, DEEP / 2]);
  // Lit by the tube below it, not by the lamps out here.
  calm.box(room, 0.05, DEEP, CEILING, [middle, top, DEEP / 2], undefined, 0.8);
  calm.sheet(room, top, PLASTER, [middle, top / 2, -0.07]);
  for (const [x, turn] of [[west + 0.05, 1], [east - 0.05, -1]] as const) calm.sheet(DEEP, top, PLASTER, [x, top / 2, DEEP / 2], [0, (turn * Math.PI) / 2, 0]);
  calm.box(room, 0.12, 0.08, TRIM, [middle, top - 0.12, -0.04]);
  for (const x of walls) calm.box(0.18, 0.12, DEEP, TRIM, [x, top - 0.12, DEEP / 2]);
  // One tube light, running into the room.
  calm.box(0.3, 0.06, 2.6, CREAM, [middle, top - 0.08, 2.6]);
  calm.box(0.1, 0.06, 2.4, '#fff6e0', [middle, top - 0.14, 2.6], undefined, 1.6);

  /** A bin of sleeves, front to the room, `w` wide along its wall. */
  const bin = (k: RoomKit, x: number, y: number, z: number, w: number, d: number, h: number, sign: string) => {
    k.box(w, h, 0.04, PINE, [x, y, z + d]);
    k.box(w, 0.05, 0.06, PINE_DARK, [x, y + h - 0.02, z + d]);
    for (const s of [-1, 1]) k.box(0.04, h, d, PINE_DARK, [x + (s * w) / 2, y, z + d / 2]);
    k.box(w * 0.6, h * 0.5, 0.02, sign, [x, y + h * 0.22, z + d + 0.02]);
    k.box(w * 0.42, h * 0.12, 0.02, CREAM, [x, y + h * 0.4, z + d + 0.03]);
    // Sleeves standing one behind the other, leaning back a little.
    const n = Math.floor(d / 0.05);
    for (let i = 0; i < n; i++) {
      const divider = i % 7 === 3;
      k.box(w - 0.1, h + (divider ? 0.12 : pick(3) * 0.012), 0.026, divider ? CREAM : i === n - 1 ? SHELF[pick(SHELF.length)]! : PAPER[pick(PAPER.length)]!, [x + (pick(3) - 1) * 0.008, y + 0.03, z + 0.04 + i * 0.05], [-0.1, 0, 0]);
    }
  };
  const tapes = (k: RoomKit, x: number, y: number, w: number, h: number) => {
    k.box(w, h, 0.05, RACK, [x, y, 0.02]);
    for (const s of [-1, 1]) k.box(0.05, h + 0.04, 0.16, PINE_DARK, [x + (s * w) / 2, y, 0.07]);
    for (const at of [0, h]) k.box(w + 0.05, 0.04, 0.16, PINE_DARK, [x, y + at, 0.07]);
    const [cols, rows] = [Math.round(w / 0.19), Math.round(h / 0.062)];
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++) if (pick(9)) k.box(w / cols - 0.03, 0.042, 0.06, PAPER[pick(PAPER.length)]!, [x - w / 2 + (c + 0.5) * (w / cols), y + 0.03 + r * ((h - 0.03) / rows), 0.07]);
  };
  /** Made-up gigs: a flat ground and one simple shape. */
  const poster = (k: RoomKit, x: number, y: number, w: number, h: number, z = 0) => {
    const [ground, a, b] = ([['#c23b3b', '#f6efe0', '#e6b64a'], [TEAL, '#e6b64a', '#f6efe0'], [INK, '#d98fa8', '#e6b64a'], ['#e6b64a', '#2b3a4a', '#c23b3b'], ['#efe2c4', PLUM, '#c9563f'], [PLUM, '#e6b64a', '#f6efe0']] as const)[pick(6)]!;
    k.box(w, h, 0.02, ground, [x, y, z + 0.02]);
    const cx = x;
    const cy = y + h * 0.58;
    const r = Math.min(w, h) * 0.32;
    const disc = (radius: number, color: string, dz: number) => k.add(new THREE.CylinderGeometry(radius, radius, 0.01, 20).rotateX(Math.PI / 2), color, [cx, cy, z + 0.035 + dz]);
    const kind = pick(4);
    if (kind === 0) for (const [i, f] of [1, 0.66, 0.3].entries()) disc(r * f, i % 2 ? ground : a, i * 0.006);
    else if (kind === 1) for (let i = 0; i < 5; i++) k.box(w * 0.1, r * (0.7 + ((i * 7) % 5) * 0.28), 0.012, i % 2 ? b : a, [x + (i - 2) * w * 0.15, cy - r, z + 0.035]);
    else if (kind === 2) for (let i = 0; i < 9; i++) k.box(r * 0.55, r * 0.55, 0.012, i % 2 ? a : b, [cx + ((i % 3) - 1) * r * 0.66, cy + (Math.floor(i / 3) - 1.4) * r * 0.66, z + 0.035]);
    else for (const s of [-1, 1]) k.box(r * 0.22, r * 1.9, 0.012, s > 0 ? a : b, [cx - s * r * 0.55, cy - r * 0.75, z + 0.035 + s * 0.004], [0, 0, s * 0.6]);
    for (const [i, l] of [0.7, 0.46].entries()) k.box(w * l, h * 0.05, 0.012, i ? b : a, [x, y + h * (0.15 - i * 0.08), z + 0.035]);
  };

  // Both sides of the aisle, all the way to the door behind you.
  for (const [x, facing] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, facing);
    for (let i = 0; i < 9; i++) {
      const along = (facing > 0 ? -1 : 1) * (1.75 + i * 1.02);
      bin(calm, along, 0.42, 0.02, 0.98, 0.5, 0.44, [TRIM, TEAL, PLUM, BRASS][i % 4]!);
      bin(calm, along, 0, 0.02, 0.98, 0.42, 0.34, [BRASS, PLUM, TRIM, TEAL][i % 4]!);
      tapes(calm, along, 1.14, 0.98, 0.78);
      poster(calm, along, 2.08, 0.8, Math.min(1.1, top - 2.35));
    }
  }
  calm.at(0, 0, 0);

  // The back wall: gigs along the top, tapes behind everybody's knees, ledges under the records for sale, and bins or posters where there is room.
  for (const y of new Set(ys)) calm.box(right - left, 0.035, 0.09, PINE, [(left + right) / 2, y - SLEEVE / 2 + 0.045, -0.02]);
  for (const [from, to] of [[west + 0.12, left - 0.08], [right + 0.08, east - 0.12]] as const) {
    const n = Math.floor((to - from) / 0.72);
    for (let i = 0; i < n; i++) {
      const [w, x] = [(to - from) / n, from + ((i + 0.5) * (to - from)) / n];
      for (const y of [1.95, 2.85]) if (y + 0.75 < high + 0.12) poster(calm, x, y, w - 0.1, 0.75, -0.07);
    }
  }
  const across = Math.max(3, Math.round(room / 0.62));
  for (let i = 0; i < across; i++) poster(calm, west + 0.08 + ((i + 0.5) * (room - 0.16)) / across, high + 0.16, 0.5, 0.66, -0.07);
  const until = low < 1.5 ? left - 0.1 : east - 0.1;
  tapes(calm, (west + 0.1 + until) / 2, 0.1, until - west - 0.1, 0.8);
  if (low < 1.5) for (let i = 0; i < 3; i++) bin(calm, left + cell[0] * (i + 0.5), 0.3, 0, cell[0] - 0.04, 0.4, 0.44, [PLUM, TEAL, TRIM][i]!);

  // The counter: a record player, the box of old tapes and a small stack of sleeves.
  const { x, width } = counter;
  solid.box(width, 0.86, 0.36, PLUM, [x, 0, 0.88]);
  for (let i = 0; i < 2; i++) solid.box(width / 2 - 0.12, 0.6, 0.03, '#84507a', [x + (i - 0.5) * (width / 2 - 0.02), 0.14, 1.06]);
  solid.box(width + 0.12, 0.06, 0.48, PINE, [x, 0.86, 0.88]);
  solid.box(width, 0.08, 0.38, PINE_DARK, [x, 0, 0.89]);
  const deck = x - width / 2 + 0.24;
  solid.box(0.38, 0.09, 0.32, TEAL, [deck, 0.92, 0.89]);
  solid.cyl(0.14, 0.14, 0.02, INK, [deck - 0.03, 1.01, 0.89], undefined, 20);
  solid.cyl(0.05, 0.05, 0.022, '#ff6b6b', [deck - 0.03, 1.011, 0.89], undefined, 14);
  solid.box(0.018, 0.018, 0.2, CREAM, [deck + 0.13, 1.04, 0.89], [0, 0.35, 0]);
  const box = x + width / 2 - 0.2;
  solid.box(0.3, 0.12, 0.22, '#b98a5a', [box, 0.92, 0.9]);
  for (let i = 0; i < 5; i++) solid.box(0.04, 0.12, 0.17, PAPER[i + 2]!, [box - 0.1 + i * 0.05, 0.96, 0.9]);

  // Crates on the floor, further along the aisle than anybody stands.
  const [rx, rz] = rug;
  for (const row of [0, 1])
    for (const s of [-1, 1]) {
      solid.at(rx + s * (0.5 + row * 0.05), 0, rz + row * 1.5, s * (row ? 0.1 : -0.12));
      bin(solid, 0, 0, -0.3, 0.8, 0.6, 0.38, [TEAL, TRIM, BRASS, PLUM][row * 2 + (s > 0 ? 1 : 0)]!);
    }
  solid.at(0, 0, 0);

  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
}

/** A sleeve on its ledge. The one you pick comes to you, and the record slides out and turns. */
function Sleeve({ at, on, cover, color, disc }: { at: [number, number]; on: boolean; cover: THREE.Texture; color: string; disc: THREE.BufferGeometry }) {
  const ref = useRef<THREE.Group>(null!);
  const record = useRef<THREE.Group>(null!);
  const out = useRef(0);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.05);
    out.current += (Number(on) - out.current) * (reducedMotion() ? 1 : 1 - Math.exp(-step * 9));
    const k = out.current;
    ref.current.position.set(at[0] - k * 0.05, at[1] + 0.08 - k * 0.03, 0.03 + k * 0.2);
    ref.current.scale.setScalar(1 + k * 0.05);
    record.current.visible = k > 0.02;
    record.current.position.x = k * 0.25;
    if (!reducedMotion()) record.current.rotation.z -= step * 3.4;
  });
  return (
    <group ref={ref}>
      <mesh castShadow>
        <boxGeometry args={[SLEEVE, SLEEVE, 0.024]} />
        <meshStandardMaterial color="#e4d8bf" roughness={0.9} />
      </mesh>
      <mesh position-z={0.0125}>
        <planeGeometry args={[SLEEVE, SLEEVE]} />
        <meshStandardMaterial map={cover} roughness={0.8} />
      </mesh>
      <group ref={record} position-z={-0.018}>
        <mesh geometry={disc}>
          <meshStandardMaterial vertexColors roughness={0.45} />
        </mesh>
        {/* Off the middle, so you see it turn. */}
        <mesh position-z={0.006}>
          <circleGeometry args={[0.1, 20]} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
        {[0, Math.PI].map((a) => (
          <mesh key={a} position-z={0.0055} rotation-z={a}>
            <ringGeometry args={[0.13, 0.27, 6, 1, 0, 0.5]} />
            <meshStandardMaterial color="#5a566a" roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** The record shop: its walls, its bins and the records for sale. */
export function RecordRoom({ plan, picked }: { plan: RoomPlan; picked: number | null }) {
  const { covers, disc } = useMemo(() => {
    const k = new RoomKit();
    k.add(new THREE.CylinderGeometry(0.285, 0.285, 0.008, 36).rotateX(Math.PI / 2), INK);
    const { lit, glow } = k.build();
    glow.dispose();
    return { covers: RECORDS.map(coverOf), disc: lit };
  }, []);
  useEffect(() => () => [...covers, disc].forEach((x) => x.dispose()), [covers, disc]);
  return (
    <>
      <Furniture plan={plan} furnish={furnish} />
      {RECORDS.map((s, i) => (
        <Sleeve key={s.id} at={plan.pegs[i]!} on={i === picked} cover={covers[i]!} color={s.color} disc={disc} />
      ))}
    </>
  );
}
