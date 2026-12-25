import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { between, planOf, type RoomPlan } from '../plan';
import type { Line } from '../trace';
import { RoomKit } from './craft';
import { dice, disc, made, measure, model, rod, shell, sides, type Show, type StopSet } from './kit';

type V3 = [number, number, number];
const [PINK, CYAN, YELLOW, GREEN, WHITE, ORANGE, INK, WOOD, WOOD_DARK, BRASS, STEEL] = ['#ff5fb8', '#6fe8ff', '#ffe04a', '#7dff9a', '#fff0dc', '#ff8a4a', '#1a1424', '#8a5a3a', '#4a2f28', '#c9953a', '#aeb6bf'] as const;
const GLASS = [PINK, CYAN, YELLOW, GREEN, WHITE, ORANGE];
/** What each sign throws on the bricks, in order. */
const SIGNS = [YELLOW, PINK, CYAN, ORANGE, WHITE, GREEN];

const plan = planOf(
  { pegs: [[-0.82, 3.0], [0, 3.14], [0.82, 3.0], [-0.82, 2.16], [0, 2.3], [0.82, 2.16]], cell: [0.8, 0.8], size: 1.08, out: 0.02, counter: { x: -0.66, width: 1.15 }, keeper: [-0.68, 0.5], you: [0.72, 1.15], walls: [-1.7, 1.7], view: between(-1.26, 1.26, 0, 4.1), eye: [0.05, -0.03] },
  { pegs: [[0.34, 2.02], [1.32, 2.2], [2.3, 2.02], [0.34, 1.12], [1.32, 1.3], [2.3, 1.12]], cell: [0.94, 0.88], size: 1.16, out: 0.02, counter: { x: -1.5, width: 1.5 }, keeper: [-1.5, 0.5], you: [-2.55, 1.2], walls: [-3.3, 3.3], view: between(-2.95, 2.95, 0, 2.95), eye: [0.06, 0] },
);
/** Where the old sign hangs, and how tall its letters are. */
const old = ({ tall }: RoomPlan) => (tall ? { x: 0, y: 3.86, h: 0.4, w: 0.36 } : { x: -1.55, y: 2.45, h: 0.5, w: 0.46 });

/** A dark brick wall with everything he has bent hanging on it: the light in here is the stock. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { west, room, top, tall } = m;
  const pick = dice(19);
  shell(calm, { ...m, top: top + 0.6 }, { wall: '#3a2438', side: '#38223a', ceiling: '#1a1222', grout: '#1a141f', tile: () => ['#4a3a44', '#443440', '#50404a'][pick(3)]!, tiles: 0.8, lamps: null });
  // Bricks, each its own colour; pink where the glass is near.
  const [bw, bh] = [0.42, 0.17];
  for (let r = 0; r < (top + 0.5) / bh; r++)
    for (let c = -1; c < room / bw; c++) {
      const [x, y] = [west + (c + 0.5 + (r % 2) / 2) * bw, r * bh];
      if (x < west || x > west + room) continue;
      const far = plan.pegs.map(([px, py]) => Math.hypot(px - x, py - y - bh / 2));
      const near = Math.min(...far);
      const lit = Math.max(0, 1 - near / 0.62);
      const base = new THREE.Color(['#5e3444', '#54303f', '#683a48', '#4c2c3c'][pick(4)]!);
      if (lit) base.lerp(new THREE.Color(SIGNS[far.indexOf(near)]!), lit * 0.42);
      calm.box(bw - 0.02, bh - 0.02, 0.05 + pick(3) * 0.008, `#${base.getHexString()}`, [x, y, -0.05]);
    }
  // Each hangs on two wires off a rail, with its own little box of trouble.
  const rows = tall ? [[-1.24, 1.24, 3.56], [-1.24, 1.24, 2.72]] : [[-0.15, 2.8, 2.68], [-0.15, 2.8, 1.74]];
  for (const [a, b, y] of rows as [number, number, number][]) calm.add(new THREE.CylinderGeometry(0.018, 0.018, b - a, 6).rotateZ(Math.PI / 2), BRASS, [(a + b) / 2, y, 0.06]);
  for (const [i, [x, y]] of plan.pegs.entries()) {
    const rail = rows[i < 3 ? 0 : 1]![2]!;
    for (const s of [-1, 1]) calm.box(0.008, Math.max(0.05, rail - y - 0.2), 0.008, INK, [x + s * 0.16, y + 0.2, 0.07]);
    calm.box(0.15, 0.09, 0.07, INK, [x + 0.24, rail - 0.05, 0.04]);
    disc(calm, 0.014, 0.01, '#ff5a3f', [x + 0.24, rail, 0.075], 6, 1.7);
  }
  // The board the old sign is screwed to.
  const o = old(plan);
  calm.box(o.w * 4.5, o.h * 1.42, 0.07, '#24304a', [o.x, o.y - o.h * 0.7, 0.02]);
  for (const s of [-1, 1]) {
    calm.box(o.w * 4.6, 0.05, 0.1, BRASS, [o.x, o.y + s * o.h * 0.71 - 0.025, 0.02]);
    for (const t of [-1, 1]) disc(calm, 0.02, 0.02, STEEL, [o.x + s * o.w * 2.1, o.y + t * o.h * 0.58, 0.055], 8);
  }
  // Sides: racks of straight tube, every colour, floor to ceiling; and signs waiting to be collected.
  sides(calm, m, (at, left) => {
    if (left)
      for (let i = 0; i < 6; i++) {
        const x = at(1.1 + i * 1.5);
        for (const y of [0.3, 1.5, 2.7]) for (const s of [-1, 1]) calm.box(0.07, 0.08, 0.36, WOOD, [x + s * 0.5, y, 0.18]);
        for (let n = 0; n < 9; n++) calm.cyl(0.024, 0.024, 2.9, GLASS[(n + i) % 6]!, [x - 0.44 + n * 0.11, 0.1, 0.1 + (n % 3) * 0.09], [0.04, 0, (n % 2) * 0.02], 6, n % 4 ? 0 : 1.25);
      }
    else
      for (let i = 0; i < 6; i++) {
        const [x, c] = [at(1.3 + i * 1.6), GLASS[(i * 2 + 1) % 6]!];
        calm.box(1.24, 1, 0.05, ['#2a3a5a', '#4a2440', '#24443f'][i % 3]!, [x, 1.3 + (i % 2) * 0.25, 0.05]);
        const y = 1.8 + (i % 2) * 0.25;
        calm.add(new THREE.TorusGeometry(0.36, 0.026, 6, 24), c, [x, y, 0.14], undefined, 1.45);
        if (i % 2) for (const s of [-1, 1]) calm.box(0.045, 0.4, 0.045, GLASS[i % 6]!, [x + s * 0.1, y - 0.2, 0.14], [0, 0, s * 0.5], 1.45);
        else calm.add(new THREE.TorusGeometry(0.17, 0.024, 6, 18, Math.PI * 1.4), GLASS[(i + 3) % 6]!, [x, y, 0.14], [0, 0, 0.9], 1.45);
        calm.box(0.7, 0.5, 0.4, WOOD_DARK, [x, 0, 0.24]);
        calm.box(0.76, 0.05, 0.44, WOOD, [x, 0.5, 0.24]);
      }
  });
  // The bench: burnt, tidy at one end, and a flame that never quite goes out.
  const { x, width } = plan.counter;
  const z = 1.02;
  solid.box(width + 0.06, 0.09, 0.54, WOOD, [x, 0.76, z]);
  solid.box(width * 0.62, 0.02, 0.4, '#4a4450', [x + width * 0.14, 0.85, z]);
  for (const s of [-1, 1]) solid.box(0.1, 0.76, 0.46, WOOD_DARK, [x + s * (width / 2 - 0.08), 0, z]);
  solid.box(width - 0.2, 0.2, 0.05, WOOD_DARK, [x, 0.52, z + 0.2]);
  for (const s of [-1, 1]) disc(solid, 0.03, 0.03, BRASS, [x + s * width * 0.2, 0.62, z + 0.225], 8);
  // Gas bottles under it, tins of electrodes on it, a bend cooling on the slab.
  for (const [i, c] of ['#3f9a8a', '#c8433a', '#3f9a8a'].entries()) {
    solid.cyl(0.085, 0.085, 0.36, c, [x - width * 0.24 + i * 0.22, 0, z], undefined, 14);
    solid.cyl(0.03, 0.08, 0.06, c, [x - width * 0.24 + i * 0.22, 0.36, z], undefined, 12);
  }
  for (const i of [0, 1, 2]) solid.cyl(0.045, 0.045, 0.1 + i * 0.03, [BRASS, STEEL, '#c8433a'][i]!, [x - width * 0.4 + i * 0.1, 0.85, z - 0.1], undefined, 10);
  const bend: V3[] = [[-0.24, 0, 0], [-0.08, 0, 0.1], [0.02, 0, -0.08], [0.14, 0, 0.08], [0.28, 0, 0]];
  solid.add(rod(bend, 0.016), '#f4e8f0', [x + width * 0.16, 0.89, z + 0.06]);
  solid.cyl(0.03, 0.045, 0.14, BRASS, [x + width * 0.36, 0.87, z - 0.1], [0, 0, 0.3], 10);
  // Cables that all go to one plug.
  const [rx, rz] = plan.rug;
  for (let i = 0; i < 5; i++) calm.add(rod([[west + 0.3 + i * 0.3, 0.012, 0.3], [rx - 0.8 + i * 0.2, 0.012, 1.9 + (i % 2) * 0.3], [rx + 0.3 - i * 0.24, 0.012, rz - 0.9 + i * 0.12], [rx + 0.6, 0.012, rz + 0.7]], 0.014, 0.5, false, 5), [INK, '#c8433a', INK, BRASS, '#3f5a9a'][i]!);
  solid.box(0.5, 0.09, 0.2, '#e8dcc8', [rx + 0.62, 0, rz + 0.75], [0, 0.3, 0]);
  for (let i = 0; i < 4; i++) solid.box(0.07, 0.07, 0.09, INK, [rx + 0.46 + i * 0.105, 0.085, rz + 0.8 - i * 0.032], [0, 0.3, 0]);
  if (!tall) {
    // A stool, and a crate of the ones that broke.
    solid.box(0.62, 0.34, 0.44, WOOD, [2.35, 0, 0.75]);
    for (let i = 0; i < 9; i++) solid.cyl(0.018, 0.018, 0.4 + (i % 3) * 0.09, GLASS[i % 6]!, [2.12 + i * 0.055, 0.26, 0.7 + (i % 3) * 0.06], [((i * 7) % 5) * 0.08 - 0.16, 0, ((i * 3) % 5) * 0.12 - 0.24], 6);
  }
  return made(solid, calm);
};

/** Bent glass: a tube of light, and a paler thread down the middle of it. */
const tube = (k: PropKit, points: V3[], color: string, smooth = 0, closed = false) => {
  k.add(rod(points, 0.024, smooth, closed, 7), color, undefined, undefined, 1.5);
  k.add(rod(points.map(([x, y, z]): V3 => [x, y, z + 0.018]), 0.009, smooth, closed, 4), '#ffffff', undefined, undefined, 1.35);
};
const ring = (x: number, y: number, r: number, from = 0, to = Math.PI * 2, n = 14): V3[] => Array.from({ length: n }, (_, i): V3 => [x + Math.cos(from + ((to - from) * i) / (to - from > 6.2 ? n : n - 1)) * r, y + Math.sin(from + ((to - from) * i) / (to - from > 6.2 ? n : n - 1)) * r, 0.03]);
const line = (...points: [number, number][]) => points.map(([x, y]): V3 => [x, y, 0.03]);
/** Straight runs with tight corners. */
const bent = (points: [number, number][], closed = false) => {
  const all = closed ? [...points, points[0]!] : points;
  return line(...all.flatMap(([x, y], i): [number, number][] => {
    const [px, py] = all[i - 1] ?? [x, y];
    return i ? [[px + (x - px) * 0.06, py + (y - py) * 0.06], [px + (x - px) * 0.5, py + (y - py) * 0.5], [px + (x - px) * 0.94, py + (y - py) * 0.94]] : [];
  }));
};
const sign = (draw: (k: PropKit) => void): StopSet['things'][string] => ({
  body(k) {
    // What it is clipped to.
    for (const s of [-1, 1]) k.box(0.02, 0.5, 0.012, STEEL, [s * 0.16, 0.02, -0.03]);
    for (const y of [0.1, 0.44]) k.box(0.36, 0.016, 0.012, STEEL, [0, y, -0.03]);
    draw(k);
  },
});
const things: StopSet['things'] = {
  bolt: sign((k) => tube(k, bent([[0.08, 0.56], [-0.17, 0.25], [0.0, 0.25], [-0.07, -0.02], [0.18, 0.32], [0.02, 0.32]], true), YELLOW, 0, true)),
  star: sign((k) => tube(k, bent(Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.12 : 0.28), 0.27 + Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.12 : 0.28)]), true), PINK, 0, true)),
  note: sign((k) => {
    for (const x of [-0.15, 0.15]) tube(k, ring(x, 0.08, 0.075), CYAN, 0.5, true);
    tube(k, bent([[-0.075, 0.09], [-0.075, 0.5], [0.225, 0.56], [0.225, 0.09]]), CYAN);
  }),
  cup: sign((k) => {
    tube(k, bent([[-0.2, 0.34], [-0.15, 0.02], [0.09, 0.02], [0.14, 0.34]], true), WHITE, 0, true);
    tube(k, ring(0.14, 0.2, 0.09, -1.5, 1.5, 7), WHITE, 0.5);
    for (const x of [-0.11, 0.05]) tube(k, line([x, 0.42], [x + 0.035, 0.47], [x - 0.02, 0.52], [x + 0.02, 0.57]), ORANGE, 0.5);
  }),
  moon: sign((k) => {
    tube(k, [...ring(-0.02, 0.28, 0.26, 0.9, 5.1, 13), ...ring(0.1, 0.27, 0.2, 4.6, 1.5, 9)], WHITE, 0.4, true);
    tube(k, bent([[0.16, 0.36], [0.16, 0.24]]), YELLOW);
    tube(k, bent([[0.1, 0.3], [0.22, 0.3]]), YELLOW);
  }),
  arrow: sign((k) => {
    tube(k, line([-0.24, 0.5], [-0.24, 0.34], [-0.16, 0.22], [0, 0.2], [0.18, 0.2]), GREEN, 0.5);
    tube(k, bent([[0.08, 0.36], [0.25, 0.2], [0.08, 0.04]]), GREEN);
    tube(k, line([-0.13, 0.5], [-0.13, 0.4], [-0.08, 0.33], [0.0, 0.31]), PINK, 0.5);
  }),
};

const shut = (points: readonly (readonly [number, number])[]) => [...points, points[0]!];
const flat = (points: V3[]) => points.map(([x, y]) => [x, y] as const);
const every = (points: readonly unknown[], n: number) => points.map((_, i) => i).filter((i) => i && (i % n === 0 || i === points.length - 1));
const lineOf = (points: Line['points'], color: string, n = 1): Line => ({ points, bends: every(points, n), color });
/** The glass of each, from one end to the other, for a finger to follow. */
export const LINES: Record<string, Line> = {
  bolt: lineOf(shut([[0.08, 0.56], [-0.17, 0.25], [0.0, 0.25], [-0.07, -0.02], [0.18, 0.32], [0.02, 0.32]]), YELLOW),
  star: lineOf(shut(Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.12 : 0.28), 0.27 + Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.12 : 0.28)] as const)), PINK),
  note: lineOf([...flat(ring(-0.15, 0.08, 0.075, 0, -6.1, 12)), [-0.075, 0.09], [-0.075, 0.5], [0.225, 0.56], [0.225, 0.09], ...flat(ring(0.15, 0.08, 0.075, 0, -6.1, 12))], CYAN, 4),
  cup: lineOf(shut([[-0.2, 0.34], [-0.15, 0.02], [0.09, 0.02], [0.14, 0.34]]), WHITE),
  moon: lineOf(shut(flat([...ring(-0.02, 0.28, 0.26, 0.9, 5.1, 13), ...ring(0.1, 0.27, 0.2, 4.6, 1.5, 9)])), WHITE, 4),
  arrow: lineOf([[-0.24, 0.5], [-0.24, 0.34], [-0.16, 0.22], [0, 0.2], [0.25, 0.2]], GREEN),
};
/** The one you are following: gas up to your finger, a spark where it stops, and a glimmer at the end to begin from. */
function Glass({ plan, show }: { plan: RoomPlan; show: NonNullable<Show['glass']> }) {
  const tubes = useMemo(() => Object.fromEntries(Object.entries(LINES).map(([id, { points }]) => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    points.forEach(([x, y], i) => i && path.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]!, 0), new THREE.Vector3(x, y, 0))));
    return [id, { path, wide: new THREE.TubeGeometry(path, 260, 0.03, 7), thin: new THREE.TubeGeometry(path, 260, 0.011, 5) }];
  })), []);
  useEffect(() => () => Object.values(tubes).forEach((t) => (t.wide.dispose(), t.thin.dispose())), [tubes]);
  const all = useRef<THREE.Group>(null!);
  const [wide, thin, spark] = [useRef<THREE.Mesh>(null!), useRef<THREE.Mesh>(null!), useRef<THREE.Mesh>(null!)];
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const { id, lit } = show.current;
    all.current.visible = !!id;
    if (!id) return;
    const { path, wide: a, thin: b } = tubes[id]!;
    const i = Object.keys(LINES).indexOf(id);
    const s = plan.size ?? 1;
    all.current.position.set(plan.pegs[i]![0], plan.pegs[i]![1] - 0.27 * s, 0.11 + (plan.out ?? 0) + 0.035 * s);
    all.current.scale.setScalar(s);
    wide.current.geometry = a;
    thin.current.geometry = b;
    a.setDrawRange(0, Math.round(lit * 260) * 42);
    b.setDrawRange(0, Math.round(lit * 260) * 30);
    (wide.current.material as THREE.MeshBasicMaterial).color.set(LINES[id]!.color).multiplyScalar(1.5);
    spark.current.visible = lit < 1;
    path.getPointAt(Math.min(1, lit), p);
    spark.current.position.copy(p).setZ(0.03);
    spark.current.scale.setScalar(reducedMotion() ? 1 : 1 + 0.28 * Math.sin(clock.elapsedTime * 7));
  });
  return (
    <group ref={all}>
      <mesh ref={wide} frustumCulled={false}><meshBasicMaterial toneMapped={false} /></mesh>
      <mesh ref={thin} position-z={0.024} frustumCulled={false}><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      <mesh ref={spark}><sphereGeometry args={[0.042, 14, 10]} /><meshBasicMaterial color="#fff6d8" toneMapped={false} /></mesh>
    </group>
  );
}

/** TUES, one stroke a letter: it stays dark but for a stutter, until the wall has a rhythm worth lighting up for. */
const LETTERS: [number, number][][][] = [
  [[[-0.36, 0.5], [0.36, 0.5]], [[0, 0.44], [0, -0.5]]],
  [[[-0.32, 0.5], [-0.32, -0.3], [-0.12, -0.5], [0.12, -0.5], [0.32, -0.3], [0.32, 0.5]]],
  [[[0.32, 0.5], [-0.3, 0.5], [-0.3, -0.5], [0.32, -0.5]], [[-0.22, 0], [0.2, 0]]],
  [[[0.32, 0.36], [0.14, 0.5], [-0.18, 0.5], [-0.32, 0.3], [-0.2, 0.06], [0.2, -0.06], [0.32, -0.3], [0.18, -0.5], [-0.14, -0.5], [-0.32, -0.36]]],
];
const Extra: StopSet['Extra'] = ({ plan, step, done, show }) => {
  const o = old(plan);
  const letters = useMemo(() => LETTERS.map((strokes) => model((k) => strokes.forEach((s) => k.add(rod(bent(s.map(([x, y]): [number, number] => [x * o.w, y * o.h])), o.h * 0.05, 0, false, 7), '#ff9a5a', undefined, undefined, 1.5)))), [o.w, o.h]);
  const flame = useMemo(() => model((k) => {
    k.add(new THREE.ConeGeometry(0.03, 0.2, 8).translate(0, 0.1, 0), '#5fb8ff', undefined, undefined, 1.6);
    k.add(new THREE.ConeGeometry(0.015, 0.11, 8).translate(0, 0.055, 0.02), '#fff0c0', undefined, undefined, 1.6);
  }), []);
  useEffect(() => () => letters.forEach((g) => (g.lit.dispose(), g.glow?.dispose())), [letters]);
  useEffect(() => () => (flame.lit.dispose(), flame.glow?.dispose()), [flame]);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const fire = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mats.current.forEach((mat, i) => {
      if (!mat) return;
      // One letter tries, now and then.
      const tries = !reducedMotion() && Math.floor(t / 1.7) % 4 === i && Math.sin(t * 47) + Math.sin(t * 31) > 1.1;
      const on = done ? 0.82 + (reducedMotion() ? 0.1 : 0.18 * Math.max(0, Math.cos(((t / step / 2) % 4 - i) * Math.PI * 0.5))) : tries ? 0.7 : 0.2;
      mat.color.setScalar(on);
    });
    if (!reducedMotion()) fire.current.scale.set(1, 0.85 + 0.2 * Math.sin(t * 17) * Math.sin(t * 7.3), 1);
  });
  const { x, width } = plan.counter;
  return (
    <>
      {show?.glass && <Glass plan={plan} show={show.glass} />}
      {letters.map((g, i) => (
        <mesh key={i} geometry={g.glow!} position={[o.x + (i - 1.5) * o.w * 1.08, o.y, 0.11]}>
          <meshBasicMaterial ref={(mat) => void (mats.current[i] = mat)} vertexColors />
        </mesh>
      ))}
      <group ref={fire} position={[x + width * 0.36 - 0.045, 1, 0.92]} rotation-z={0.3}>
        <mesh geometry={flame.glow!}><meshBasicMaterial vertexColors transparent opacity={0.85} /></mesh>
      </group>
    </>
  );
};

export const neonShop: StopSet = { furnish, things, Extra, plan, light: 'night' };
