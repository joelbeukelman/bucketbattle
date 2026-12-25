import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import type { PropKit } from '../../scene/props';
import { drawFilm, FILM, type Film } from '../film';
import { between, planOf, type RoomPlan } from '../plan';
import { RoomKit } from './craft';
import { cut, dice, disc, made, measure, model, rod, sides, type StopSet } from './kit';

const [CURTAIN, CURTAIN_DARK, GOLD, GOLD_DARK, NIGHT, INK, WOOD, WOOD_DARK, CREAM, STEEL, ROPE] = ['#c02a3c', '#8f1c30', '#e6b64a', '#b07f2c', '#243a6a', '#1f1a28', '#b8784a', '#6a4130', '#f6efe0', '#aeb6bf', '#d9bf8a'] as const;

const plan = planOf(
  { pegs: [[-1.07, 2.08], [-0.642, 2.08], [-0.214, 2.08], [0.214, 2.08], [0.642, 2.08], [1.07, 2.08]], cell: [0.428, 0.62], size: 0.66, out: 0.45, counter: { x: -0.7, width: 0.9 }, keeper: [-0.7, 1.1], you: [0.68, 1.5], walls: [-2, 2], view: between(-1.3, 1.3, 0, 3.95), eye: [0, -0.02] },
  { pegs: [[0.04, 1.24], [0.56, 1.24], [1.08, 1.24], [1.6, 1.24], [2.12, 1.24], [2.64, 1.24]], cell: [0.52, 0.72], size: 0.8, out: 0.45, counter: { x: -1.3, width: 0.9 }, keeper: [-1.25, 1.1], you: [-2.3, 1.5], walls: [-3.6, 3.6], view: between(-3, 3, 0, 3), eye: [0, 0] },
  [between(-1.3, 1.3, 0.66, 3.62), between(-0.3, 2.98, 0.8, 2.86)],
);
/** The sheet the film is shown on: its middle, and how wide. */
const sheet = ({ tall }: RoomPlan) => (tall ? { x: 0, y: 2.98, w: 1.86 } : { x: 1.34, y: 2.21, w: 2.06 });
/** The opening: how wide, how high, and where the sea begins. */
const opening = ({ walls: [w, e], tall }: RoomPlan) => (tall ? { x: 0, w: e - w - 0.5, top: 3.62, sea: 1.35 } : { x: 0, w: e - w - 0.9, top: 2.82, sea: 0.62 });

/** You stand on a stage: gold round the edge, a painted sea behind, and everything that makes a storm on ropes from the flies. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { west, room, middle, tall, deep } = m;
  const pick = dice(29);
  const o = opening(plan);
  const top = o.top + 1.2;
  // Stage boards, running away from you, worn pale down the middle; then the pit.
  const edge = 3.1;
  for (let i = 0; i < room / 0.3; i++) for (let j = 0; j < 3; j++) {
    const x = west + (i + 0.5) * 0.3;
    calm.box(0.284, 0.02, 1.04, ['#c98a56', '#bd7e4c', '#d29662', '#b57646'][pick(4)]!, [x, -0.02, 0.02 + j * 1.06 + ((i * 5) % 3) * 0.02 + 0.5]);
  }
  calm.box(room, 0.14, 0.16, GOLD_DARK, [middle, -0.1, edge + 0.12]);
  calm.box(room, 0.9, 0.05, CURTAIN_DARK, [middle, -0.95, edge + 0.16]);
  calm.box(room, 0.02, deep, '#2a1a20', [middle, -0.96, edge + deep / 2]);
  for (let i = 0; i < (tall ? 7 : 12); i++) {
    // Footlights, each in its shell.
    const x = middle + (i - (tall ? 3 : 5.5)) * 0.56;
    solid.add(new THREE.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-0.9), GOLD, [x, 0.02, edge]);
    calm.add(new THREE.SphereGeometry(0.052, 9, 6), '#fff0b8', [x, 0.07, edge - 0.08], undefined, 1.5);
  }
  // The sky, painted: bands of blue, stars, and a moon with a face left out.
  const sky = top - 0.6;
  calm.box(room, sky, 0.02, NIGHT, [middle, 0, -0.12]);
  for (const [i, c] of ['#2d4a82', '#3a5f98', '#4c79aa', '#6a98ba'].entries()) calm.box(room, (o.top - o.sea) * (0.62 - i * 0.14), 0.01, c, [middle, 0, -0.105 + i * 0.012]);
  for (let i = 0; i < 34; i++) {
    const [x, y, r] = [west + 0.2 + ((i * 0.618) % 1) * (room - 0.4), o.sea + 0.9 + ((i * 0.377) % 1) * (o.top - o.sea - 1), 0.018 + (i % 3) * 0.01];
    calm.box(r * 2, r * 0.6, 0.006, '#fff2c0', [x, y, -0.04], [0, 0, 0.4], 1.1);
    calm.box(r * 0.6, r * 2, 0.006, '#fff2c0', [x + r * 0.2, y - r * 0.7, -0.038], [0, 0, 0.4], 1.1);
  }

  // Gold round the opening, in steps; scallops of curtain across the top.
  const half = o.w / 2;
  for (const s of [-1, 1]) {
    solid.box(0.3, o.top + 0.1, 0.16, GOLD, [o.x + s * (half + 0.16), 0, 2.2]);
    calm.box(0.1, o.top, 0.05, '#f4d488', [o.x + s * (half + 0.13), 0.05, 2.3]);
    for (let i = 0; i < Math.floor(o.top / 0.32); i++) disc(calm, 0.045, 0.03, '#fff0b8', [o.x + s * (half + 0.245), 0.24 + i * 0.32, 2.28], 10, 1.25);
    calm.box(7, top + 1, 0.1, '#5a1a26', [o.x + s * (half + 3.8), 0, 2.16]);
    // Papered in gold frames, a lamp between each.
    for (let i = 0; i < 6; i++) for (const [y, h] of [[0.25, 0.9], [1.4, o.top - 1.7]] as const) {
      const x = o.x + s * (half + 0.72 + i * 0.72);
      calm.box(0.6, h, 0.02, GOLD_DARK, [x, y, 2.22]);
      calm.box(0.54, h - 0.06, 0.02, h > 0.9 ? '#7a2434' : '#6a1e2c', [x, y + 0.03, 2.23]);
      if (h > 0.9) for (let n = 0; n < Math.floor(h / 0.4); n++) calm.add(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 4).rotateX(Math.PI / 2), GOLD_DARK, [x, y + 0.26 + n * 0.4, 2.255]);
      if (h < 1) {
        calm.box(0.06, 0.16, 0.05, GOLD, [x + s * 0.36, 1.32, 2.26]);
        calm.add(new THREE.CylinderGeometry(0.11, 0.05, 0.14, 12, 1, true), '#ffe6b0', [x + s * 0.36, 1.56, 2.32], undefined, 1.25);
      }
    }
    // The curtain, drawn back and tied.
    const folds = tall ? 4 : 6;
    for (let i = 0; i < folds; i++) {
      const [x, c] = [o.x + s * (half - 0.05 - i * 0.12), i % 2 ? CURTAIN : CURTAIN_DARK];
      const waist = o.top * 0.36;
      const swing = s * (i / folds) * 0.36;
      solid.add(new THREE.CylinderGeometry(0.1, 0.075, o.top - waist, 9).translate(0, (o.top - waist) / 2, 0), c, [x + swing, waist, 1.9 + (i % 2) * 0.06], [0, 0, swing * -0.36]);
      solid.add(new THREE.CylinderGeometry(0.07, 0.105, waist, 9).translate(0, waist / 2, 0), c, [x, 0, 1.9 + (i % 2) * 0.06], [0, 0, swing * -0.7]);
    }
    solid.box(0.12 * folds + 0.12, 0.09, 0.22, GOLD, [o.x + s * (half - 0.05 * folds - 0.04), o.top * 0.355, 1.95], [0, 0, s * 0.12]);
    solid.cyl(0.02, 0.06, 0.2, GOLD, [o.x + s * (half - 0.12 * folds), o.top * 0.355 - 0.2, 2.02], undefined, 9);
  }
  calm.box(room + 2, 1.6, 0.14, '#5a1a26', [middle, o.top + 0.12, 2.16]);
  solid.box(o.w + 0.6, 0.22, 0.2, GOLD, [o.x, o.top + 0.02, 2.2]);
  const swags = tall ? 5 : 8;
  for (let i = 0; i < swags; i++) {
    const w = o.w / swags;
    const x = o.x - half + (i + 0.5) * w;
    for (const [n, c] of [CURTAIN, CURTAIN_DARK, CURTAIN].entries()) calm.add(new THREE.CircleGeometry(w * (0.52 - n * 0.13), 14, Math.PI, Math.PI).scale(1, 0.82, 1), c, [x, o.top + 0.03, 2.06 + n * 0.02]);
    calm.add(new THREE.TorusGeometry(w * 0.5, 0.02, 5, 14, Math.PI).rotateZ(Math.PI).scale(1, 0.82, 1), GOLD, [x, o.top + 0.03, 2.05]);
    calm.cyl(0.015, 0.05, 0.16, GOLD, [x + w / 2, o.top - 0.14, 2.1], undefined, 8);
  }
  const crest = Math.min(0.5, o.top * 0.15);
  if (!tall) disc(solid, crest * 0.8, 0.08, GOLD, [o.x, o.top + 0.16, 2.3], 9);

  // Two bars and a rope to each thing; sandbags to keep them honest.
  for (const y of [...m.rows]) {
    const xs = plan.pegs.map(([x]) => x);
    const [a, b] = [Math.min(...xs) - 0.36, Math.max(...xs) + 0.36];
    const bar = y + 0.34 * plan.size! + 0.06;
    calm.add(new THREE.CylinderGeometry(0.02, 0.02, b - a, 8).rotateZ(Math.PI / 2), WOOD_DARK, [(a + b) / 2, bar, 0.5]);
    for (const x of [a + 0.08, b - 0.08]) calm.box(0.014, top - bar, 0.014, ROPE, [x, bar, 0.5]);
    for (const [x, py] of plan.pegs) if (py === y) for (const s of [-1, 1]) calm.box(0.01, 0.09, 0.01, ROPE, [x + s * 0.13 * plan.size!, bar - 0.09, 0.5]);
  }
  // A bed sheet on two lines, with pegs along the top. It is a cinema again.
  const s = sheet(plan);
  const [sw, sh] = [s.w + 0.14, (s.w * FILM[1]) / FILM[0] + 0.14];
  solid.box(sw, sh, 0.02, '#fbf6e8', [s.x, s.y - sh / 2, 0.555]);
  calm.add(new THREE.CylinderGeometry(0.018, 0.018, sw + 0.3, 8).rotateZ(Math.PI / 2), WOOD_DARK, [s.x, s.y + sh / 2 + 0.01, 0.56]);
  for (const d of [-1, 1]) calm.box(0.014, top - s.y, 0.014, ROPE, [s.x + d * (sw / 2 + 0.1), s.y + sh / 2, 0.55]);
  for (let i = 0; i < 6; i++) calm.box(0.03, 0.09, 0.03, i % 2 ? GOLD : CURTAIN, [s.x - sw / 2 + 0.1 + (i * (sw - 0.2)) / 5, s.y + sh / 2 - 0.045, 0.58]);
  sides(calm, m, (at, left) => {
    // The wings: brick in the dark, ropes on cleats, flats leaning where they were left.
    for (let i = 0; i < 9; i++) {
      const x = at(0.5 + i * 0.2);
      calm.box(0.022, top, 0.022, ROPE, [x, 0.7, 0.14]);
      calm.box(0.05, 0.2, 0.06, WOOD_DARK, [x, 0.8 + (i % 2) * 0.12, 0.13]);
      if (i % 3 === 0) calm.blob(0.13, '#8a6a4a', [x, 0.5, 0.2]);
    }
    calm.box(2.1, top, 0.04, left ? '#4a2a34' : '#46283a', [at(1.05), 0, 0]);
  });

  // A box office till? No: his wind-up player, a flower horn and a stool.
  const { x, width } = plan.counter;
  const z = 1.62;
  solid.box(width * 0.72, 0.5, 0.42, WOOD_DARK, [x, 0.02, z]);
  for (const s of [-1, 1]) solid.box(width * 0.3, 0.38, 0.02, WOOD, [x + s * width * 0.17, 0.08, z + 0.215]);
  solid.box(width * 0.78, 0.06, 0.46, GOLD_DARK, [x, 0.52, z]);
  solid.cyl(0.16, 0.16, 0.02, INK, [x + 0.02, 0.59, z], undefined, 22);
  solid.cyl(0.05, 0.05, 0.024, CURTAIN, [x + 0.02, 0.59, z], undefined, 12);
  solid.add(new THREE.CylinderGeometry(0.2, 0.03, 0.26, 10, 1, true).rotateZ(0.7).rotateY(0.5), GOLD, [x - 0.2, 0.84, z]);
  solid.add(rod([[x + 0.06, 0.62, z + 0.05], [x + 0.02, 0.76, z - 0.1], [x - 0.12, 0.74, z - 0.03]], 0.018, 0.5), GOLD_DARK);
  // A star on the floor, for where to stand; and the first row, empty.
  const [sx, sz] = [plan.you[0], plan.you[1] + 0.02];
  calm.add(cut(Array.from({ length: 10 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.17 : 0.4), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.17 : 0.4)]), 0.008, 0.002).rotateX(-Math.PI / 2), '#f4d488', [sx, 0.002, sz]);
  for (let r = 0; r < 3; r++) for (let i = 0; i < (tall ? 5 : 9); i++) {
    const cx = middle + (i - (tall ? 2 : 4)) * 0.74 + (r % 2) * 0.2;
    const cz = 4.9 + r * 0.95;
    solid.box(0.6, 0.56, 0.12, CURTAIN, [cx, -0.6, cz]);
    solid.add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), CURTAIN, [cx, -0.04, cz]);
    solid.box(0.07, 0.42, 0.44, GOLD_DARK, [cx - 0.36, -0.94, cz - 0.16]);
  }
  return made(solid, calm);
};

const string = (k: PropKit) => [-0.13, 0.13].forEach((x) => k.box(0.01, 0.07, 0.01, ROPE, [x, 0.54, 0]));
const things: StopSet['things'] = {
  thunder: {
    body: string,
    part: {
      at: [0, 0.54, 0],
      turn: [0.5, 0, 0.05],
      draw(k) {
        k.box(0.44, 0.03, 0.05, WOOD_DARK, [0, -0.02, 0]);
        // A sheet of tin, never flat again.
        for (let i = 0; i < 5; i++) k.box(0.4, 0.105, 0.012, i % 2 ? '#c3c9ce' : '#dfe4ea', [0, -0.12 - i * 0.098, (i % 2) * 0.012], [i % 2 ? 0.16 : -0.16, 0, 0]);
        for (const s of [-1, 1]) k.box(0.05, 0.13, 0.03, INK, [s * 0.15, -0.54, 0.015]);
      },
    },
  },
  hooves: {
    body(k) {
      string(k);
      k.box(0.44, 0.035, 0.2, WOOD, [0, 0.03, 0]);
      for (const s of [-1, 1]) k.box(0.01, 0.48, 0.01, ROPE, [s * 0.2, 0.06, 0]);
      k.add(new THREE.SphereGeometry(0.135, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#7a4a30', [-0.1, 0.065, 0.02]);
    },
    part: {
      at: [0.09, 0.18, 0.04],
      swing: [-0.03, -0.09, 0],
      turn: [0, 0, 0.4],
      draw(k) {
        k.add(new THREE.SphereGeometry(0.135, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-1.25), '#8a5636', [0, 0.07, 0]);
        k.add(new THREE.CylinderGeometry(0.128, 0.128, 0.012, 16).rotateX(Math.PI / 2 - 1.25 + Math.PI / 2), CREAM, [0, 0.07, 0]);
        k.add(new THREE.TorusGeometry(0.128, 0.013, 5, 18).rotateX(0.32), '#5a3424', [0, 0.07, 0.004]);
      },
    },
  },
  whistle: {
    body(k) {
      string(k);
      k.at(0, 0.27, 0, 0);
      k.add(new THREE.CylinderGeometry(0.052, 0.052, 0.36, 14).rotateZ(0.7), '#3f9fc4', [0.02, 0.02, 0]);
      k.add(new THREE.CylinderGeometry(0.058, 0.058, 0.045, 14).rotateZ(0.7), GOLD, [-0.09, -0.075, 0]);
      k.add(new THREE.CylinderGeometry(0.03, 0.056, 0.12, 12).rotateZ(0.7), INK, [0.165, 0.14, 0]);
      k.box(0.05, 0.035, 0.02, INK, [0.09, 0.075, 0.045], [0, 0, 0.7]);
      for (const [x, y] of [[-0.13, 0.27], [0.13, 0.27]] as const) k.box(0.008, 0.16, 0.008, ROPE, [x, y - 0.14, 0]);
      k.at(0, 0, 0, 0);
    },
    part: {
      at: [-0.1, 0.19, 0],
      swing: [-0.1, -0.12, 0],
      draw(k) {
        k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8).rotateZ(0.7), STEEL, [-0.03, -0.035, 0]);
        k.add(new THREE.TorusGeometry(0.036, 0.012, 6, 14), GOLD, [-0.115, -0.135, 0]);
      },
    },
  },
  crash: {
    body: string,
    part: {
      at: [0, 0.3, 0],
      turn: [0, 0, 0.5],
      draw(k) {
        k.box(0.42, 0.34, 0.24, '#e0733a', [0, -0.18, 0]);
        for (const y of [-0.18, 0.12]) k.box(0.45, 0.045, 0.27, WOOD_DARK, [0, y, 0]);
        for (const s of [-1, 1]) k.box(0.045, 0.34, 0.27, WOOD_DARK, [s * 0.205, -0.18, 0]);
        // What is in it, more or less.
        k.add(cut([[0, 0.12], [0.035, 0.035], [0.12, 0.03], [0.05, -0.02], [0.08, -0.11], [0, -0.055], [-0.08, -0.11], [-0.05, -0.02], [-0.12, 0.03], [-0.035, 0.035]], 0.014, 0.003), '#ffe25a', [0, 0, 0.122]);
      },
    },
  },
  rain: {
    body: string,
    part: {
      at: [0, 0.3, 0],
      turn: [0, 0, -0.9],
      draw(k) {
        k.add(new THREE.CylinderGeometry(0.072, 0.072, 0.54, 14).rotateZ(-0.95), '#5a9a7a');
        for (const n of [-0.24, -0.12, 0, 0.12, 0.24]) k.add(new THREE.CylinderGeometry(0.077, 0.077, n ? 0.026 : 0.07, 14).rotateZ(-0.95), n ? '#f0c040' : CURTAIN, [Math.sin(0.95) * n, Math.cos(0.95) * n, 0]);
        for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 14).rotateZ(-0.95), WOOD_DARK, [Math.sin(0.95) * 0.27 * s, Math.cos(0.95) * 0.27 * s, 0]);
      },
    },
  },
  door: {
    body(k) {
      string(k);
      for (const s of [-1, 1]) k.box(0.05, 0.52, 0.08, CREAM, [s * 0.185, 0.02, 0]);
      k.box(0.44, 0.05, 0.09, CREAM, [0, 0.5, 0]);
      k.box(0.44, 0.03, 0.12, WOOD_DARK, [0, 0, 0]);
      k.box(0.32, 0.48, 0.02, INK, [0, 0.02, -0.03]);
    },
    part: {
      at: [-0.155, 0.03, 0.03],
      turn: [0, -1.1, 0],
      draw(k) {
        k.box(0.31, 0.465, 0.03, '#4a78b8', [0.155, 0, 0]);
        for (const y of [0.05, 0.27]) k.box(0.2, 0.15, 0.012, '#7aa4d8', [0.155, y, 0.016]);
        k.add(new THREE.SphereGeometry(0.024, 9, 6), GOLD, [0.27, 0.23, 0.035]);
      },
    },
  },
};

/** The film, drawn on the sheet as it runs. */
function Projection({ plan, film }: { plan: RoomPlan; film: Film }) {
  const { map, pen } = useMemo(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [...FILM];
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return { map, pen: canvas.getContext('2d')! };
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  const n = useRef(0);
  useFrame(() => {
    // Between reels nothing much moves.
    if (film.on !== 'play' && n.current++ % 3) return;
    drawFilm(pen, film, reducedMotion() ? 1 : performance.now() / 1000);
    map.needsUpdate = true;
  });
  const { x, y, w } = sheet(plan);
  return (
    <mesh position={[x, y, 0.572]}>
      <planeGeometry args={[w, (w * FILM[1]) / FILM[0]]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

/** Three cut-out waves, a boat, and a moon that comes on when there is a storm worth lighting. */
const Extra: StopSet['Extra'] = ({ plan, step, done, show }) => {
  const o = opening(plan);
  const span = plan.walls[1] - plan.walls[0] + 1;
  const parts = useMemo(() => {
    const waves = ['#2f7f9a', '#256a88', '#1c5272'].map((c, n) => model((k) => {
      const pts: [number, number][] = [[-span / 2, -1.4]];
      const w = 0.5 + n * 0.07;
      for (let x = -span / 2; x < span / 2; x += w) pts.push([x, 0.02], [x + w * 0.3, 0.07], [x + w * 0.62, 0.17], [x + w * 0.86, 0.19], [x + w * 0.74, 0.11], [x + w * 0.84, 0.03]);
      pts.push([span / 2, -1.4]);
      k.add(cut(pts, 0.035, 0.006), c);
      for (let x = -span / 2; x < span / 2; x += w) k.box(w * 0.3, 0.026, 0.01, '#d8f0ee', [x + w * 0.6, 0.12, 0.036], [0, 0, 0.42]);
    }));
    const boat = model((k) => {
      k.add(cut([[-0.34, 0.16], [-0.24, -0.06], [0.22, -0.06], [0.36, 0.18]], 0.04), '#c8553a');
      k.box(0.56, 0.03, 0.05, CREAM, [0, 0.1, 0.02]);
      k.box(0.024, 0.62, 0.024, WOOD_DARK, [0, 0.12, 0.02]);
      k.add(cut([[0.03, 0.2], [0.3, 0.22], [0.03, 0.68]], 0.02, 0.004), CREAM);
      k.add(cut([[-0.03, 0.22], [-0.2, 0.24], [-0.03, 0.58]], 0.02, 0.004), '#f0c75a');
    });
    const moon = model((k) => {
      k.add(new THREE.CircleGeometry(0.34, 28), '#ffeeb0', undefined, undefined, 1.2);
      for (const [x, y, r] of [[-0.1, 0.1, 0.07], [0.12, -0.05, 0.05], [-0.04, -0.15, 0.04]] as const) k.add(new THREE.CircleGeometry(r, 12), '#f0d48a', [x, y, 0.004], undefined, 1.1);
    });
    return { waves, boat, moon };
  }, [span]);
  useEffect(() => () => [...parts.waves, parts.boat, parts.moon].forEach((g) => (g.lit.dispose(), g.glow?.dispose())), [parts]);
  const waves = useRef<(THREE.Group | null)[]>([]);
  const boat = useRef<THREE.Group>(null!);
  const light = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    light.current.color.setScalar(done ? 1 : 0.55);
    if (reducedMotion()) return;
    const [much, pace] = done ? [0.13, Math.PI / step / 4] : [0.045, 0.7];
    waves.current.forEach((g, i) => g && g.position.set(Math.sin(t * pace + i * 2) * much, o.sea - i * 0.16 + Math.cos(t * pace + i * 2) * much * 0.3, 0.02 + i * 0.12));
    boat.current.position.set((plan.tall ? 0.05 : -0.55) + Math.sin(t * pace * 0.5) * much * 2, o.sea + 0.14 + Math.cos(t * pace) * much * 0.35, 0.08);
    boat.current.rotation.z = Math.sin(t * pace) * (done ? 0.14 : 0.05);
  });
  const paint = <meshStandardMaterial vertexColors flatShading roughness={0.9} />;
  return (
    <>
      {show?.film && <Projection plan={plan} film={show.film} />}
      {parts.waves.map((g, i) => (
        <group key={i} ref={(el) => void (waves.current[i] = el)} position={[0, o.sea - i * 0.16, 0.02 + i * 0.12]}>
          <mesh geometry={g.lit} receiveShadow>{paint}</mesh>
        </group>
      ))}
      <group ref={boat} position={[plan.tall ? 0.05 : -0.55, o.sea + 0.14, 0.08]} scale={plan.tall ? 0.56 : 1}>
        <mesh geometry={parts.boat.lit}>{paint}</mesh>
      </group>
      <mesh geometry={parts.moon.glow!} position={plan.tall ? [1.16, 3.22, -0.03] : [-1.75, 2.25, -0.03]} scale={plan.tall ? 0.6 : 1.05}>
        <meshBasicMaterial ref={light} vertexColors />
      </mesh>
    </>
  );
};

export const theater: StopSet = { furnish, things, Extra, plan, light: 'stage' };
