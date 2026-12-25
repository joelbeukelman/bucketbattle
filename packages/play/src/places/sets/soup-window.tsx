import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { RoomKit } from './craft';
import { dice, measure, model, shell, shelves, type StopSet } from './kit';

const [RUST, RUST_DARK, CREAM, HONEY, WOOD, WOOD_DARK, STEEL, INK, TEAL, SCALLION] = ['#c25a2a', '#8f3b1c', '#f6efe0', '#f0a63a', '#c08a50', '#6a3f24', '#aeb6bf', '#2b2836', '#3f8a7c', '#5f9a4a'] as const;

/** Something round, turned from its outline, bottom to top. */
const turned = (outline: [r: number, y: number][], seg = 16) => new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function pot(k: PropKit, [x, y, z]: [number, number, number], s: number, color: string, { lid = true, soup = HONEY }: { lid?: boolean; soup?: string } = {}) {
  k.add(turned([[0, 0], [0.24 * s, 0], [0.29 * s, 0.04 * s], [0.31 * s, 0.3 * s], [0.335 * s, 0.32 * s], [0.335 * s, 0.345 * s], [0.29 * s, 0.345 * s], [0.28 * s, 0.3 * s]], 18), color, [x, y, z]);
  for (const t of [-1, 1]) k.add(new THREE.TorusGeometry(0.055 * s, 0.018 * s, 5, 10).rotateX(Math.PI / 2), INK, [x + t * 0.345 * s, y + 0.24 * s, z]);
  if (lid) {
    k.add(turned([[0.335 * s, 0], [0.32 * s, 0.03 * s], [0.18 * s, 0.085 * s], [0, 0.1 * s]], 18), color, [x, y + 0.345 * s, z]);
    k.cyl(0.045 * s, 0.03 * s, 0.05 * s, INK, [x, y + 0.44 * s, z], undefined, 10);
  } else k.add(new THREE.CylinderGeometry(0.285 * s, 0.285 * s, 0.01, 18), soup, [x, y + 0.31 * s, z]);
}
function bowl(k: PropKit, [x, y, z]: [number, number, number], s: number, color: string) {
  k.add(turned([[0, 0], [0.07 * s, 0], [0.075 * s, 0.02 * s], [0.13 * s, 0.06 * s], [0.155 * s, 0.115 * s], [0.14 * s, 0.115 * s], [0.11 * s, 0.06 * s], [0, 0.04 * s]], 14), color, [x, y, z]);
  k.add(new THREE.CylinderGeometry(0.158 * s, 0.152 * s, 0.016 * s, 14, 1, true), CREAM, [x, y + 0.1 * s, z]);
}
function onion(k: PropKit, [x, y, z]: [number, number, number], s: number, color = '#d99a4a') {
  k.add(turned([[0, 0], [0.05 * s, 0.01 * s], [0.085 * s, 0.06 * s], [0.075 * s, 0.11 * s], [0.03 * s, 0.145 * s], [0.012 * s, 0.19 * s], [0, 0.19 * s]], 10), color, [x, y, z]);
}
const scallion = (k: PropKit, [x, y, z]: [number, number, number], turn: number) => {
  k.at(x, y, z, turn);
  k.cyl(0.013, 0.018, 0.13, CREAM, [0, 0.018, 0], [0, 0, -Math.PI / 2], 7);
  for (const s of [-1, 0, 1]) k.cyl(0.006, 0.014, 0.24, SCALLION, [0.12, 0.018 + s * 0.004, s * 0.012], [0, s * 0.1, -Math.PI / 2 + s * 0.05], 6);
  k.at(0, 0, 0);
};

/** Warm tiles, pots over your head, a thick chopping board, lanterns and four stools. */
const furnish: StopSet['furnish'] = (plan) => {
  const solid = new RoomKit();
  const calm = new RoomKit();
  const m = measure(plan);
  const { west, east, left, high, room, middle, tall } = m;
  const pick = dice(61);
  shell(calm, m, { wall: '#f0bf78', side: '#dfa35e', ceiling: '#7a3a20', trim: RUST_DARK, grout: '#6a4530', tile: (i, j) => ((i + j) % 2 ? '#e2c193' : '#c9764a'), tiles: 0.5 });
  // Glazed tiles behind the stove, in rows that are not quite the same.
  for (let r = 0; r < 6; r++)
    for (let i = 0; i < room / 0.3; i++) {
      const at = west + (i + (r % 2 ? 0.5 : 0)) * 0.3 + 0.15;
      if (at < east - 0.1) calm.box(0.285, 0.185, 0.03, pick(9) ? ['#e8f0e4', '#dbe8dc', '#eef2e6'][pick(3)]! : TEAL, [at, 0.18 + r * 0.2, -0.065]);
    }
  calm.box(room, 0.05, 0.07, RUST, [middle, 1.4, -0.05]);
  shelves(calm, m, { back: '#fff0cc', wood: WOOD_DARK, edge: RUST });

  // Down both sides: shelves of bowls, jars and tins under a rail of pans.
  for (const [x, turn] of [[west + 0.05, Math.PI / 2], [east - 0.05, -Math.PI / 2]] as const) {
    calm.at(x, 0, 0, turn);
    const s = turn > 0 ? -1 : 1;
    calm.box(8, 0.06, 0.06, INK, [s * 4.4, 3.05, 0.2]);
    for (let r = 0; r < 4; r++) {
      calm.box(8, 0.05, 0.36, WOOD, [s * 4.4, 0.5 + r * 0.62, 0.18]);
      for (let i = 0; i < 10; i++) {
        const at = s * (0.6 + i * 0.72);
        calm.at(x, 0, 0, turn);
        const y = 0.55 + r * 0.62;
        if ((i + r) % 3 === 0) for (let b = 0; b < 3; b++) calm.add(turned([[0, 0], [0.08, 0], [0.16, 0.08], [0.18, 0.13], [0.165, 0.13], [0.12, 0.06]], 12), b % 2 ? CREAM : [RUST, TEAL][r % 2]!, [at, y + b * 0.075, 0.18]);
        else if ((i + r) % 3 === 1) for (const d of [-0.13, 0.13]) {
          calm.cyl(0.095, 0.095, 0.24, ['#b5432c', '#e8c25a', '#7a9a4a', '#8a4a34'][pick(4)]!, [at + d, y, 0.18], undefined, 12);
          calm.cyl(0.1, 0.1, 0.045, WOOD_DARK, [at + d, y + 0.24, 0.18], undefined, 12);
        }
        else {
          calm.box(0.44, 0.2, 0.28, '#b98a52', [at, y, 0.18]);
          for (const d of [-0.12, 0, 0.12]) calm.add(turned([[0, 0], [0.05, 0.01], [0.085, 0.06], [0.075, 0.11], [0.02, 0.16], [0, 0.17]], 9), pick(2) ? '#d99a4a' : '#a8486a', [at + d, y + 0.14, 0.18]);
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const at = s * (0.8 + i * 0.9);
      calm.box(0.03, 0.26, 0.03, INK, [at, 2.8, 0.22]);
      calm.add(new THREE.CylinderGeometry(0.2, 0.17, 0.07, 16).rotateX(Math.PI / 2), i % 2 ? '#c9953a' : STEEL, [at, 2.62, 0.24]);
    }
  }
  calm.at(0, 0, 0);

  // Behind the counter: the stove, two pots on it, and ladles on a rail.
  const [sx, sy] = tall ? [0.6, 1.02] : [left - 1.15, 1.02];
  const sw = 1.3;
  calm.box(sw, sy - 0.14, 0.4, INK, [sx, 0.08, 0.13]);
  calm.box(sw + 0.04, 0.06, 0.44, STEEL, [sx, sy - 0.06, 0.13]);
  for (const s of [-1, 1]) {
    calm.box(sw * 0.4, 0.4, 0.02, '#3d3a4a', [sx + s * sw * 0.24, 0.3, 0.335]);
    calm.box(sw * 0.32, 0.03, 0.04, STEEL, [sx + s * sw * 0.24, 0.66, 0.35]);
    for (const d of [-0.1, 0.1]) calm.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10).rotateX(Math.PI / 2), RUST, [sx + s * sw * 0.24 + d, 0.82, 0.34]);
    // The flame under it.
    for (let f = 0; f < 7; f++) calm.add(new THREE.ConeGeometry(0.018, 0.05, 5), f % 2 ? '#5ab8f0' : '#8fd8ff', [sx + s * 0.32 - 0.15 + f * 0.05, sy + 0.02, 0.28], undefined, 1.2);
    pot(calm, [sx + s * 0.32, sy + 0.035, 0.14], tall ? 0.72 : 0.86, s < 0 ? TEAL : RUST, { lid: s < 0 });
  }
  if (!tall) {
    calm.box(1.5, 0.04, 0.04, INK, [sx, 2.3, 0.06]);
    for (let i = 0; i < 5; i++) {
      const at = sx - 0.6 + i * 0.3;
      calm.box(0.022, 0.34 + (i % 2) * 0.08, 0.02, i % 2 ? WOOD : STEEL, [at, 1.94 - (i % 2) * 0.08, 0.07]);
      calm.add(new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), STEEL, [at, 1.96 - (i % 2) * 0.08, 0.09]);
    }
    // The menu: four lines, one painted out.
    calm.box(1.2, 0.72, 0.04, WOOD_DARK, [sx, 2.52, -0.04]);
    calm.box(1.08, 0.6, 0.02, '#33463f', [sx, 2.58, -0.01]);
    for (let i = 0; i < 4; i++) calm.box([0.62, 0.7, 0.5, 0.66][i]!, 0.045, 0.01, i === 2 ? '#4d6259' : CREAM, [sx - 0.12 + ([0.62, 0.7, 0.5, 0.66][i]! - 0.7) / 2, 3.06 - i * 0.13, 0.005], [0, 0, 0.012 * (i - 1)]);
  }
  // Garlic and chillies on strings, by the shelves.
  const gx = tall ? plan.counter.x - 0.36 : left - 0.24;
  const gy = tall ? 2.02 : 2.3;
  for (const [i, c] of [CREAM, '#c8342a'].entries()) {
    calm.box(0.014, 0.66, 0.014, WOOD_DARK, [gx + i * 0.17 - 0.08, gy - 0.62, 0.02]);
    for (let n = 0; n < 6; n++) {
      if (i) calm.add(new THREE.ConeGeometry(0.026, 0.13, 6), c, [gx + 0.09 + (n % 2 ? 0.04 : -0.04), gy - 0.12 - n * 0.09, 0.05], [Math.PI, 0, n % 2 ? 0.4 : -0.4]);
      else onion(calm, [gx - 0.08 + (n % 2 ? 0.035 : -0.035), gy - 0.16 - n * 0.09, 0.05], 0.62, c);
    }
  }

  // The counter: planks, a thick end-grain board, and what is about to be chopped.
  const { x, width: w } = plan.counter;
  solid.box(w - 0.06, 0.1, 0.4, INK, [x, 0, 0.88]);
  solid.box(w, 0.74, 0.44, WOOD_DARK, [x, 0.1, 0.88]);
  for (let i = 0; i < 6; i++) solid.box(w / 6 - 0.014, 0.7, 0.03, [RUST, '#b5512a', '#cc6430'][i % 3]!, [x - w / 2 + (w / 6) * (i + 0.5), 0.12, 1.105]);
  solid.box(w + 0.1, 0.06, 0.54, WOOD, [x, 0.84, 0.88]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) solid.box(0.098, 0.075, 0.098, (i + j) % 2 ? '#d9a868' : '#c08a50', [x - 0.25 + i * 0.1, 0.9, 0.8 + j * 0.1]);
  for (const i of [0, 1, 2]) scallion(solid, [x - 0.2, 0.975, 0.8 + i * 0.05], 0.12 - i * 0.1);
  for (let i = 0; i < 9; i++) solid.add(new THREE.TorusGeometry(0.014, 0.006, 4, 7).rotateX(Math.PI / 2), i % 3 ? SCALLION : '#b8d49a', [x + 0.05 + (i % 4) * 0.045, 0.982, 0.92 + (i % 3) * 0.04]);
  onion(solid, [x + 0.24, 0.975, 0.84], 0.75);
  for (let i = 0; i < 3; i++) bowl(solid, [x + w / 2 - 0.16, 0.9 + i * 0.05, 0.9], 0.95, [TEAL, CREAM, RUST][i]!);
  solid.cyl(0.05, 0.045, 0.15, TEAL, [x - w / 2 + 0.13, 0.9, 0.84], undefined, 10);
  for (let i = 0; i < 4; i++) solid.cyl(0.007, 0.007, 0.2, [WOOD, '#e8c890'][i % 2]!, [x - w / 2 + 0.1 + i * 0.02, 0.98, 0.84], [0, 0, (i - 1.5) * -0.14], 5);
  // Four stools.
  if (!tall)
    for (let i = 0; i < 4; i++) {
      const [px, pz] = [plan.rug[0] - 1.2 + i * 0.95, plan.rug[1] + (i % 2) * 0.12];
      solid.cyl(0.24, 0.22, 0.09, i % 2 ? TEAL : RUST, [px, 0.62, pz], undefined, 16);
      solid.cyl(0.23, 0.23, 0.03, '#c9953a', [px, 0.6, pz], undefined, 16);
      for (let l = 0; l < 4; l++) solid.box(0.045, 0.62, 0.045, WOOD_DARK, [px + Math.cos(l * 1.571 + 0.785) * 0.17, 0, pz + Math.sin(l * 1.571 + 0.785) * 0.17], [Math.sin(l * 1.571 + 0.785) * -0.08, 0, Math.cos(l * 1.571 + 0.785) * 0.08]);
      solid.add(new THREE.TorusGeometry(0.175, 0.016, 5, 16).rotateX(Math.PI / 2), '#c9953a', [px, 0.24, pz]);
    }
  void high;
  const { lit, glow: none } = solid.build();
  none.dispose();
  const { lit: around, glow } = calm.build();
  return { lit, around, glow };
};

const board = (k: PropKit) => {
  for (let i = 0; i < 6; i++) k.box(0.098, 0.09, 0.28, i % 2 ? '#d9a868' : '#c08a50', [-0.25 + i * 0.1, 0, -0.02]);
};
const things: StopSet['things'] = {
  cleaver: {
    body(k) {
      board(k);
      for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.085, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.9, 1), '#e8d6b8', [-0.1 + s * 0.09, 0.09, 0]);
    },
    part: {
      at: [0.24, 0.2, 0.05],
      turn: [0, 0, -0.45],
      draw(k) {
        k.box(0.36, 0.22, 0.022, STEEL, [-0.26, -0.02, 0]);
        k.box(0.36, 0.035, 0.012, '#dfe4ea', [-0.26, -0.045, 0]);
        k.add(new THREE.TorusGeometry(0.022, 0.006, 5, 10), INK, [-0.4, 0.15, 0.01]);
        k.box(0.2, 0.06, 0.045, WOOD_DARK, [0.02, 0.1, 0]);
        for (const i of [0, 1]) k.add(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 6).rotateX(Math.PI / 2), '#c9953a', [-0.02 + i * 0.08, 0.13, 0]);
      },
    },
  },
  knife: {
    body(k) {
      board(k);
      for (const i of [0, 1, 2]) scallion(k, [-0.27, 0.09, -0.04 + i * 0.045], 0.05 - i * 0.05);
      for (let i = 0; i < 5; i++) k.add(new THREE.TorusGeometry(0.016, 0.007, 4, 7).rotateX(Math.PI / 2), i % 2 ? SCALLION : '#b8d49a', [0.14 + (i % 3) * 0.045, 0.1, -0.02 + (i % 2) * 0.07]);
    },
    part: {
      at: [-0.2, 0.16, 0.05],
      turn: [0, 0, 0.5],
      draw(k) {
        const blade = new THREE.Shape([[0, 0], [0.26, 0], [0.3, 0.075], [0, 0.09]].map(([x, y]) => new THREE.Vector2(x!, y!)));
        k.add(new THREE.ExtrudeGeometry(blade, { depth: 0.01, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), STEEL, [-0.06, 0, 0]);
        k.box(0.17, 0.05, 0.04, RUST, [0.32, 0.03, 0.005]);
        k.box(0.025, 0.055, 0.045, '#c9953a', [0.245, 0.028, 0.005]);
      },
    },
  },
  pot: {
    body: (k) => pot(k, [0, 0, 0], 0.88, TEAL, { lid: false }),
    part: {
      at: [0, 0.31, 0],
      swing: [0, 0.11, 0],
      turn: [0, 0, 0.2],
      draw(k) {
        k.add(turned([[0.295, 0], [0.28, 0.028], [0.16, 0.075], [0, 0.09]], 18), RUST);
        k.cyl(0.042, 0.03, 0.05, INK, [0, 0.085, 0], undefined, 10);
      },
    },
  },
};

/** Steam off the open pot, lanterns that sway; and once you have been, Tuesday's pot: the big one, back on. */
const Extra: StopSet['Extra'] = ({ plan, done }) => {
  const m = useMemo(() => measure(plan), [plan]);
  const made = useMemo(
    () => ({
      lantern: model((k) => {
        k.box(0.012, 0.3, 0.012, INK, [0, -0.02, 0]);
        k.cyl(0.07, 0.07, 0.03, WOOD_DARK, [0, -0.05, 0], undefined, 12);
        for (let i = 0; i < 4; i++) k.add(new THREE.CylinderGeometry([0.12, 0.165, 0.165, 0.12][i], [0.165, 0.18, 0.165, 0.09][i], 0.075, 12, 1, true), ['#ffb04a', '#ff9f38', '#ffab44', '#ff9a34'][i]!, [0, -0.088 - i * 0.075, 0], undefined, 1.15);
        k.cyl(0.06, 0.06, 0.03, WOOD_DARK, [0, -0.385, 0], undefined, 12);
        for (const s of [-1, 0, 1]) k.box(0.014, 0.12, 0.014, '#c8342a', [s * 0.022, -0.5, 0]);
      }),
      tuesday: model((k) => {
        pot(k, [0, 0, 0], 1.04, '#e0a92e', { lid: false, soup: '#d8662a' });
        for (let i = 0; i < 7; i++) k.add(new THREE.TorusGeometry(0.022, 0.009, 4, 7).rotateX(Math.PI / 2), i % 2 ? SCALLION : CREAM, [Math.cos(i * 2.4) * 0.16, 0.33, Math.sin(i * 2.4) * 0.16]);
        // Stars painted round it, by hand.
        for (const a of [-0.6, 0, 0.6]) k.add(new THREE.CircleGeometry(0.045, 5).translate(0, 0, 0.318), '#c8342a', [0, 0.17, 0], [0, a, 0]);
        k.box(0.022, 0.42, 0.022, WOOD, [0.12, 0.26, 0.06], [0, 0, -0.35]);
      }),
    }),
    [],
  );
  useEffect(() => () => Object.values(made).forEach((g) => (g.lit.dispose(), g.glow?.dispose())), [made]);
  const steam = useRef<THREE.InstancedMesh>(null!);
  const hung = useRef<(THREE.Group | null)[]>([]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const [sx, sy] = m.tall ? [0.92, 1.3] : [m.left - 0.83, 1.36];
  const [tx, tz] = m.tall ? [plan.counter.x + 0.25, 1.0] : [plan.counter.x + plan.counter.width / 2 + 0.62, 0.55];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (!reducedMotion()) hung.current.forEach((g, i) => g && (g.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.06));
    for (let i = 0; i < 16; i++) {
      const big = i > 7;
      const up = (t * 0.22 + i / 8 + (i % 3) * 0.04) % 1;
      const s = big && !done ? 0 : Math.sin(up * Math.PI) * (0.045 + up * 0.075);
      m4.makeScale(s, s * 1.25, s).setPosition((big ? tx : sx) + Math.sin(t * 0.9 + i * 2.1) * 0.06 + ((i % 3) - 1) * 0.05, (big ? (m.tall ? 1.2 : 1.25) : sy) + up * 0.75, big ? tz : 0.16);
      steam.current.setMatrixAt(i, m4);
    }
    steam.current.instanceMatrix.needsUpdate = true;
  });
  const paint = (g: ReturnType<typeof model>) => (
    <>
      <mesh geometry={g.lit} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.6} />
      </mesh>
      {g.glow && (
        <mesh geometry={g.glow}>
          <meshBasicMaterial vertexColors />
        </mesh>
      )}
    </>
  );
  const lanterns = m.tall ? [-1.05, 1.05] : [m.left - 1.75, m.left - 0.25, m.right + 0.32];
  return (
    <>
      {lanterns.map((x, i) => (
        <group key={x} ref={(g) => void (hung.current[i] = g)} position={[x, m.tall ? m.high + 0.42 : m.high + 0.5, 0.45]}>
          {paint(made.lantern)}
        </group>
      ))}
      {done && (
        <group position={[tx, m.tall ? 0.9 : 0.9, tz]} scale={m.tall ? 0.6 : 0.8}>
          {paint(made.tuesday)}
        </group>
      )}
      <instancedMesh ref={steam} args={[undefined, undefined, 16]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color="#fff6e6" transparent opacity={0.32} depthWrite={false} />
      </instancedMesh>
    </>
  );
};

export const soupWindow: StopSet = { furnish, things, Extra };
