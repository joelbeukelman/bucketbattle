import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { RoomKit } from './craft';
import { counter, dice, measure, model, picture, shell, shelves, type StopSet } from './kit';

const [GREEN, GREEN_DARK, CREAM, BRASS, WOOD, WOOD_DARK, STEEL, INK, OXBLOOD, TAN] = ['#3f6b52', '#27402f', '#f6efe0', '#c9953a', '#a8693a', '#5f3b26', '#aeb6bf', '#2b2836', '#8a3427', '#c98a4a'] as const;
const LEATHERS = [OXBLOOD, INK, TAN, '#6b4128', '#3d5f9a', '#d8433a', '#e3c9a0'];

/** A cut-out with thickness and its edges taken off, in the middle of z. */
function slab(points: [number, number][], depth: number, s = 1, edge = 0.012) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x * s, y * s)));
  return new THREE.ExtrudeGeometry(shape, { depth: depth * s - edge * 2, bevelThickness: edge, bevelSize: edge * 0.8, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, -(depth * s) / 2 + edge);
}
/** A shoe from the side, toe to +x, standing on y; `tall` goes from a slipper (0.16) to a boot (0.42). */
export function shoe(k: PropKit, [x, y, z]: [number, number, number], s: number, color: string, { sole = WOOD_DARK, tall = 0.17, laces = CREAM, turn = 0 }: { sole?: string; tall?: number; laces?: string | null; turn?: number } = {}) {
  const put = (g: THREE.BufferGeometry, c: string) => k.add(g.rotateY(turn), c, [x, y, z]);
  put(slab([[-0.2, 0.05], [-0.2, 0], [-0.09, 0], [-0.08, 0.028], [0, 0.024], [0.03, 0], [0.2, 0], [0.245, 0.03], [0.245, 0.05]], 0.17, s, 0.008), sole);
  put(slab([[-0.19, 0.05], [-0.205, tall], [-0.05, tall], [-0.02, Math.min(tall, 0.2)], [0.08, 0.155], [0.18, 0.14], [0.235, 0.1], [0.235, 0.05]], 0.155, s), color);
  // The cuff, the toe cap's seam, and laces across the tongue.
  put(slab([[-0.212, tall - 0.028], [-0.212, tall + 0.008], [-0.04, tall + 0.008], [-0.04, tall - 0.028]], 0.17, s, 0.006), sole);
  put(slab([[0.125, 0.05], [0.115, 0.153], [0.128, 0.152], [0.138, 0.05]], 0.165, s, 0.004), sole);
  if (laces) for (let i = 0; i < (tall > 0.3 ? 4 : 2); i++) put(new THREE.BoxGeometry(0.05 * s, 0.014 * s, 0.17 * s).translate((0.045 - i * 0.03) * s, (0.172 + i * (tall > 0.3 ? 0.055 : 0.02)) * s, 0), laces);
}

/** Deep green walls, a worn brass counter, and shoes with paper tickets to the ceiling. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, left, high, room, middle, tall } = m;
  const pick = dice(23);
  shell(calm, m, { wall: '#5b8768', side: '#4d7759', ceiling: '#e6d3ac', trim: GREEN_DARK, grout: '#3a2a20', tile: () => ['#a8744a', '#9c6a42', '#b47f52'][pick(3)]!, tiles: 0.42 });
  calm.box(room, 0.9, 0.05, GREEN, [middle, 0.16, -0.05]);
  calm.box(room, 0.05, 0.08, BRASS, [middle, 1.06, -0.04]);
  for (let i = 0; i < room / 0.42; i++) calm.box(0.03, 0.88, 0.03, GREEN_DARK, [west + 0.12 + i * 0.42, 0.17, -0.03]);
  shelves(calm, m, { back: '#f0dcb0', wood: WOOD_DARK, edge: BRASS });

  // Shoes waiting for their people, down both sides, each with its ticket.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    for (let r = 0; r < (tall ? 6 : 5); r++) {
      calm.box(8, 0.045, 0.34, WOOD, [s * 4.3, 0.42 + r * 0.6, 0.17]);
      for (let i = 0; i < 9; i++) {
        const [at, c] = [s * (0.62 + i * 0.84), LEATHERS[pick(7)]!];
        shoe(calm, [at, 0.465 + r * 0.6, 0.17], 0.98, c, { tall: pick(3) ? 0.18 : 0.4, laces: null });
        calm.box(0.09, 0.13, 0.008, CREAM, [at + 0.2, 0.28 + r * 0.6, 0.345], [0, 0, (pick(5) - 2) * 0.07]);
      }
    }
  }
  calm.at(0, 0, 0);

  // Behind the counter: a rack of lasts, and reels of thread.
  const [bx, by] = tall ? [0.72, 1.5] : [left - 1.15, 1.95];
  calm.box(tall ? 1.24 : 1.34, 0.045, 0.3, WOOD_DARK, [bx, by, 0.08]);
  for (const s of [-1, 1]) calm.box(0.04, 0.14, 0.2, BRASS, [bx + s * 0.56, by - 0.14, 0.03]);
  for (let i = 0; i < 6; i++) {
    const [at, c] = [bx - 0.54 + i * 0.13, [OXBLOOD, CREAM, INK, TAN, '#d8433a', GREEN_DARK][i]!];
    for (const y of [0.045, 0.165]) calm.cyl(0.045, 0.045, 0.02, TAN, [at, by + y, 0.1], undefined, 12);
    calm.cyl(0.036, 0.036, 0.11, c, [at, by + 0.06, 0.1], undefined, 12);
  }
  if (!tall) for (const i of [0, 1]) shoe(calm, [bx + 0.32 + i * 0.12, by + 0.045, 0.02 + i * 0.13], 0.62, '#d9b48a', { sole: '#d9b48a', laces: null, tall: 0.2 });
  if (!tall) picture(calm, left - 1.15, 2.55, 0.9, 0.62, WOOD_DARK, CREAM, [[-0.22, 0.2, 0.2, 0.6, OXBLOOD], [0.14, 0.62, 0.36, 0.1, INK], [0.14, 0.4, 0.36, 0.1, BRASS]]);
  // A sign over it all: one big boot.
  shoe(calm, [tall ? middle - 0.15 : left + 1.2, high + 0.16, 0.04], 1.5, TAN, { sole: WOOD_DARK, tall: 0.42 });

  counter(solid, plan, { body: GREEN, panel: GREEN_DARK, top: BRASS });
  const { x, width: w } = plan.counter;
  // Worn bright where the shoes go down, a row of nails along the front, tools, and a shoe on its last.
  for (const i of [0, 1, 2]) solid.cyl(0.075 - i * 0.012, 0.075 - i * 0.012, 0.006, '#e6b64a', [x - 0.05 + i * 0.16, 0.9, 0.98 + (i % 2) * 0.05], undefined, 12);
  for (let i = 0; i < 12; i++) solid.add(new THREE.SphereGeometry(0.011, 6, 4), '#e6b64a', [x - w / 2 + 0.06 + i * ((w - 0.12) / 11), 0.87, 1.145]);
  solid.box(0.12, 0.22, 0.12, INK, [x - w / 2 + 0.2, 0.9, 0.8]);
  shoe(solid, [x - w / 2 + 0.22, 1.12, 0.8], 0.86, OXBLOOD, { turn: 0.25 });
  solid.box(0.3, 0.022, 0.03, WOOD, [x + w / 2 - 0.26, 0.905, 1.02], [0, 0.35, 0]);
  solid.box(0.05, 0.05, 0.11, STEEL, [x + w / 2 - 0.4, 0.9, 1.07], [0, 0.35, 0]);
  for (const i of [0, 1]) solid.cyl(0.06, 0.06, 0.045, [INK, OXBLOOD][i]!, [x + w / 2 - 0.1 - i * 0.02, 0.9 + i * 0.046, 0.82], undefined, 14);
  // Out on the floor: a bench, and a box of heels.
  if (!tall) {
    const [rx, rz] = plan.rug;
    solid.box(1.7, 0.08, 0.5, WOOD, [rx + 0.6, 0.42, rz]);
    solid.box(1.6, 0.09, 0.44, OXBLOOD, [rx + 0.6, 0.5, rz]);
    for (const s of [-1, 1]) for (const t of [-1, 1]) solid.box(0.07, 0.42, 0.07, WOOD_DARK, [rx + 0.6 + s * 0.74, 0, rz + t * 0.18]);
    shoe(solid, [rx + 0.2, 0, rz + 0.5], 1, TAN, { turn: -0.5 });
    shoe(solid, [rx + 0.55, 0, rz + 0.62], 1, TAN, { turn: -0.2 });
  }
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

const block = (k: PropKit) => {
  k.box(0.6, 0.07, 0.26, WOOD, [0, 0, -0.02]);
  k.box(0.5, 0.012, 0.2, BRASS, [0, 0.07, -0.02]);
};
const things: StopSet['things'] = {
  heel: { body: block, part: { at: [0.17, 0.085, -0.02], turn: [0, 0, -0.42], draw: (k) => shoe(k, [-0.19, 0, 0], 1.12, OXBLOOD, { tall: 0.4 }) } },
  toe: {
    body: block,
    part: {
      at: [-0.2, 0.085, -0.02],
      turn: [0, 0, 0.42],
      draw(k) {
        shoe(k, [0.2, 0.012, 0], 1.12, INK, { tall: 0.19, sole: '#aeb6bf' });
        k.box(0.13, 0.014, 0.17, '#dfe4ea', [0.38, 0, 0]);
      },
    },
  },
  brush: {
    body(k) {
      k.cyl(0.17, 0.17, 0.07, INK, [0.02, 0, -0.02], undefined, 18);
      k.cyl(0.15, 0.15, 0.012, OXBLOOD, [0.02, 0.068, -0.02], undefined, 18);
    },
    part: {
      at: [0, 0.09, 0],
      swing: [0.13, 0, 0],
      draw(k) {
        for (let i = 0; i < 9; i++) k.box(0.043, 0.12, 0.13, i % 2 ? '#e8d3a8' : '#d9bf8a', [-0.2 + i * 0.05, 0, 0]);
        k.box(0.5, 0.06, 0.16, WOOD, [0, 0.11, 0]);
        k.add(slab([[-0.22, 0], [-0.12, 0.09], [0.12, 0.09], [0.22, 0]], 0.12), WOOD_DARK, [0, 0.165, 0]);
        k.box(0.16, 0.02, 0.005, BRASS, [0, 0.13, 0.08]);
      },
    },
  },
};

/** A clock with a pendulum, and tap shoes that dance on their shelf once they are heard. */
const Extra: StopSet['Extra'] = ({ plan, step, done }) => {
  const m = useMemo(() => measure(plan), [plan]);
  const made = useMemo(
    () => ({
      clock: model((k) => {
        k.box(0.34, 0.62, 0.1, WOOD_DARK, [0, 0, 0]);
        k.box(0.4, 0.05, 0.14, WOOD, [0, 0.62, 0]);
        k.box(0.4, 0.05, 0.14, WOOD, [0, -0.03, 0]);
        k.add(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 20).rotateX(Math.PI / 2), CREAM, [0, 0.45, 0.055]);
        k.add(new THREE.TorusGeometry(0.128, 0.014, 5, 20), '#e6b64a', [0, 0.45, 0.062]);
        k.box(0.014, 0.085, 0.008, INK, [0, 0.45, 0.07]);
        k.box(0.012, 0.07, 0.008, INK, [0.03, 0.44, 0.07], [0, 0, -1.2]);
        k.box(0.22, 0.27, 0.01, '#f0dcb0', [0, 0.03, 0.05]);
      }),
      bob: model((k) => {
        k.box(0.012, 0.2, 0.01, '#c9953a', [0, -0.2, 0]);
        k.add(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 14).rotateX(Math.PI / 2), '#e6b64a', [0, -0.2, 0]);
      }),
      tap: model((k) => shoe(k, [0, 0, 0], 0.74, INK, { sole: '#dfe4ea', tall: 0.18 })),
    }),
    [],
  );
  useEffect(() => () => Object.values(made).forEach((g) => g.lit.dispose()), [made]);
  const bob = useRef<THREE.Group>(null!);
  const shoes = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!reducedMotion()) bob.current.rotation.z = Math.sin((t * Math.PI) / (step * 2)) * 0.3;
    shoes.current.forEach((s, i) => {
      if (!s) return;
      // Heel, heel, toe.
      const beat = (t / step / 2 + i * 0.5) % 2;
      const lift = done && !reducedMotion() ? Math.max(0, Math.sin(beat * Math.PI)) : 0;
      s.position.y = lift * 0.07;
      s.rotation.z = lift * (i ? 0.3 : -0.3);
    });
  });
  const [cx, cy] = m.tall ? [-0.13, 1.3] : [m.left - 0.27, 1.32];
  const [sx, sy] = m.tall ? [1.06, 1.545] : [m.left - 1.15, 1.28];
  const paint = (g: THREE.BufferGeometry) => (
    <mesh geometry={g} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.6} />
    </mesh>
  );
  return (
    <>
      <group position={[cx, cy, 0]} scale={m.tall ? 0.8 : 1}>
        {paint(made.clock.lit)}
        <group ref={bob} position={[0, 0.28, 0.065]}>
          {paint(made.bob.lit)}
        </group>
      </group>
      <group position={[sx, sy, 0.1]}>
        {[0, 1].map((i) => (
          <group key={i} ref={(g) => void (shoes.current[i] = g)} position={[i * (m.tall ? 0.22 : 0.36) - 0.12, 0, i * 0.1 - 0.03]}>
            {paint(made.tap.lit)}
          </group>
        ))}
      </group>
    </>
  );
};

export const shoeRepair: StopSet = { furnish, things, Extra };
