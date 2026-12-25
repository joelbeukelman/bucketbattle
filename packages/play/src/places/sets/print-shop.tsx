import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion } from '../../battle/transition';
import { between, planOf, type RoomPlan } from '../plan';
import { cellOf, drawPoster, SHEET } from '../poster';
import { RoomKit } from './craft';
import { cut, dice, disc, made, measure, model, shell, sides, type StopSet } from './kit';

const [PAPER, RED, BLUE, YELLOW, INK, STEEL, STEEL_DARK, GREEN, WOOD, BRASS] = ['#fbf4e0', '#e0533a', '#3f9fc4', '#f0c040', '#26303f', '#aeb6bf', '#6a7684', '#3f7a5c', '#b98a58', '#c9953a'] as const;
const INKS = [RED, BLUE, YELLOW, INK];

const plan = planOf(
  { pegs: [[-0.84, 2.22], [0, 2.22], [0.84, 2.22]], cell: [0.84, 0.86], size: 1.2, out: 0.34, counter: { x: -0.7, width: 1.05 }, keeper: [-0.66, 0.86], you: [0.76, 1.25], walls: [-1.9, 1.9], view: between(-1.3, 1.3, 0, 4.44), close: between(-1.28, 1.28, 1.72, 4.42), eye: [-0.04, 0.03] },
  { pegs: [[0.34, 1.46], [1.36, 1.46], [2.38, 1.46]], cell: [1.02, 1], size: 1.44, out: 0.34, counter: { x: -1.6, width: 1.5 }, keeper: [-1.3, 0.86], you: [-2.5, 1.25], view: between(-2.95, 3, 0, 3.7), close: between(-0.3, 3, 0.84, 3.68), eye: [-0.05, 0.03] },
);
/** The paper: a strip as long as the room, running over everybody's heads. */
const web = ({ tall }: RoomPlan) => (tall ? { y: 2.86, h: 1.44 } : { y: 2.16, h: 1.4 });
/** The wheels that drive it: where, how big, how many teeth, and which way. */
const wheels = ({ tall, pegs }: RoomPlan): [x: number, y: number, r: number, teeth: number, color: string][] =>
  tall ? [[0.04, 1.22, 0.5, 20, RED], [0.72, 0.86, 0.265, 10, STEEL], [-1.1, 1.36, 0.24, 9, BRASS]] : [[-0.42, 1.36, 0.56, 22, RED], [-1.24, 1.74, 0.34, 13, STEEL], [pegs[0]![0] + 0.1, 0.52, 0.3, 12, BRASS]];

/** One press the length of the room, a river of paper over it, and the wheels that turn both. */
const furnish: StopSet['furnish'] = (plan) => {
  const [solid, calm] = [new RoomKit(), new RoomKit()];
  const m = measure(plan);
  const { west, east, room, middle, top, left, right, low, tall } = m;
  const pick = dice(61);
  shell(calm, { ...m, top: top + 1.2 }, { wall: '#e2d6ba', side: '#d8ccb0', ceiling: '#b8b0a2', grout: '#6f6a64', tile: () => ['#8f8a82', '#99948b', '#87827a', '#938d86'][pick(4)]!, tiles: 1.2, lamps: null, trim: '#5a6470' });
  // Ink that never came out of the floor.
  for (const [dx, dz, r, c] of [[-0.7, 1.7, 0.2, 3], [0.2, 2.1, 0.13, 0], [0.55, 2.0, 0.09, 1], [-0.3, 2.7, 0.16, 2], [0.9, 2.8, 0.22, 3], [0.1, 3.3, 0.1, 0]] as const) calm.add(new THREE.CylinderGeometry(r, r, 0.004, 11).scale(1.3, 1, 0.8), INKS[c]!, [plan.rug[0] + dx, 0.004, dz]);

  // The strip's two rollers, and what holds them up.
  const w = web(plan);
  for (const s of [-1, 1]) {
    const x = s < 0 ? west + 0.16 : east - 0.16;
    calm.cyl(0.09, 0.09, w.h + 0.16, STEEL, [x, w.y - 0.08, 0.16], undefined, 16);
  }
  for (const y of [w.y - 0.07, w.y + w.h + 0.03]) calm.box(room, 0.045, 0.12, GREEN, [middle, y, 0.1]);
  calm.box(room, w.h, 0.012, '#d6c59c', [middle, w.y, 0.2]);
  for (const s of [0, 1]) calm.box(room, 0.02, 0.004, '#b9a679', [middle, w.y + s * (w.h - 0.02), 0.209]);

  // The press itself: a green iron bed with a shelf along it for the three things you work.
  const [bx, bw] = tall ? [middle, room - 0.2] : [(left + right) / 2 + 0.05, right - left + 0.3];
  const shelf = low - 0.02;
  if (tall) calm.box(bw, shelf - 0.3, 0.1, '#33664d', [bx, 0.2, 0]);
  else calm.box(bw, shelf - 0.15, 0.4, '#33664d', [bx, 0.1, 0.1]);
  solid.box(bw + 0.06, 0.12, 0.62, GREEN, [bx, shelf - 0.1, 0.3]);
  solid.box(bw + 0.06, 0.03, 0.64, BRASS, [bx, shelf + 0.005, 0.3]);
  calm.box(bw, plan.cell[1] + 0.06, 0.03, '#cfe0d4', [bx, shelf, 0.02]);
  // Behind each, a proof in one colour.
  for (const [i, [x, y]] of plan.pegs.entries()) {
    const s = plan.cell[0];
    calm.box(s * 0.88, plan.cell[1] * 0.9, 0.014, PAPER, [x, y - plan.cell[1] * 0.42, 0.05], [0, 0, (i - 1) * 0.02]);
    if (i === 0) disc(calm, s * 0.34, 0.01, '#f2b8a4', [x, y + 0.01, 0.066], 28);
    else if (i === 1) calm.box(s * 0.62, s * 0.62, 0.01, '#b4d8e4', [x, y - s * 0.3, 0.07]);
    else calm.add(cut([[-0.38 * s, -0.32 * s], [0.38 * s, -0.32 * s], [0, 0.38 * s]], 0.012, 0.002), '#f6dfa0', [x, y, 0.064]);
    calm.box(0.1, 0.05, 0.03, INK, [x, y + plan.cell[1] * 0.42, 0.06]);
  }
  for (let i = 0; i <= 8; i++) disc(calm, 0.026, 0.02, BRASS, [bx - bw / 2 + 0.12 + (i * (bw - 0.24)) / 8, shelf - 0.04, 0.61], 8);
  // Where the wheels sit: a plate with their bearings.
  for (const [x, y, r] of wheels(plan)) disc(calm, r * 0.5, 0.12, STEEL_DARK, [x, y, 0], 18);
  if (tall) {
    for (const s of [-1, 1]) solid.box(0.16, shelf - 0.1, 0.34, GREEN, [s * 1.44, 0, 0.3]);
    calm.box(bw, 0.22, 0.4, INK, [bx, 0, 0.12]);
  } else {
    // The bed's own front: drawers of type and one big dial.
    for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) {
      const x = bx - bw / 2 + 1.05 + i * 0.68;
      calm.box(0.6, 0.24, 0.03, '#3f7a5c', [x, 0.18 + r * 0.3, 0.31]);
      calm.box(0.16, 0.06, 0.02, PAPER, [x, 0.3 + r * 0.3, 0.33]);
      calm.box(0.14, 0.03, 0.04, BRASS, [x, 0.23 + r * 0.3, 0.335]);
    }
    // Over on the left the day's work is drying on a wall of its own.
    calm.box(2.4, 0.05, 0.05, WOOD, [-1.75, 2.1, 0.03]);
  }
  // Sides: posters pegged on lines to the left, flat drawers and tins to the right.
  sides(calm, m, (at, isLeft) => {
    for (let i = 0; i < 7; i++) {
      const x = at(0.95 + i * 1.15);
      if (isLeft) for (const [row, y] of [0.42, 1.55].entries()) {
        const c = INKS[(i + row * 2) % 4]!;
        calm.box(0.86, 1, 0.014, PAPER, [x, y, 0.06], [0, 0, ((i * 3 + row) % 3 - 1) * 0.02]);
        const shape = (i + row) % 3;
        if (shape === 0) disc(calm, 0.27, 0.01, c, [x, y + 0.6, 0.076], 20);
        else if (shape === 1) for (let n = 0; n < 4; n++) calm.box(0.64, 0.08, 0.01, n % 2 ? c : INKS[(i + 1) % 4]!, [x, y + 0.36 + n * 0.14, 0.076]);
        else calm.box(0.4, 0.4, 0.01, c, [x, y + 0.36, 0.076], [0, 0, 0.6]);
        calm.box(0.6, 0.1, 0.01, INK, [x, y + 0.12, 0.076]);
        for (const s of [-1, 1]) calm.box(0.03, 0.09, 0.04, WOOD, [x + s * 0.3, y + 0.96, 0.08]);
      } else {
        calm.box(1.05, 1.1, 0.5, i % 2 ? WOOD : '#a87a4a', [x, 0, 0.26]);
        for (let r = 0; r < 7; r++) {
          calm.box(0.97, 0.12, 0.02, i % 2 ? '#c99a68' : WOOD, [x, 0.06 + r * 0.148, 0.515]);
          calm.box(0.14, 0.035, 0.02, BRASS, [x, 0.1 + r * 0.148, 0.535]);
        }
        for (const y of [1.62, 2.12]) calm.box(1.05, 0.045, 0.3, WOOD, [x, y, 0.16]);
        for (let n = 0; n < 5; n++) for (const [row, y] of [1.1, 1.665, 2.165].entries()) {
          if ((n + i + row) % 5 === 0) continue;
          calm.cyl(0.085, 0.085, 0.24, STEEL, [x - 0.4 + n * 0.2, y, 0.16], undefined, 12);
          calm.cyl(0.087, 0.087, 0.13, INKS[(n + i + row) % 4]!, [x - 0.4 + n * 0.2, y + 0.05, 0.16], undefined, 12);
        }
      }
    }
    if (isLeft) for (const y of [1.44, 2.56]) calm.box(8.4, 0.012, 0.012, INK, [at(4.5), y, 0.08]);
  });
  // Tin shades on long cords.
  for (const x of tall ? [-1.62, 1.62] : [-2.6]) {
    calm.box(0.012, 0.9, 0.012, INK, [x, top + 0.1, 1]);
    calm.add(new THREE.CylinderGeometry(0.05, 0.24, 0.16, 16, 1, true), RED, [x, top + 0.04, 1]);
    calm.add(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), '#fff6d8', [x, top - 0.03, 1], undefined, 1.5);
  }

  // A stone to work on: stacks of what is done, one skew; a slab of ink, half rolled out.
  const { x, width } = plan.counter;
  const z = 1.36;
  solid.box(width + 0.04, 0.08, 0.5, '#d8dde0', [x, 0.72, z]);
  solid.box(width - 0.06, 0.66, 0.4, WOOD, [x, 0.06, z]);
  for (let i = 0; i < 3; i++) {
    solid.box(width - 0.14, 0.17, 0.02, '#c99a68', [x, 0.1 + i * 0.2, z + 0.205]);
    solid.box(0.18, 0.03, 0.03, BRASS, [x, 0.17 + i * 0.2, z + 0.22]);
  }
  for (let i = 0; i < 9; i++) solid.box(0.36, 0.018, 0.28, i % 3 ? PAPER : '#efe4c8', [x - width * 0.22 + ((i * 7) % 5) * 0.006, 0.8 + i * 0.019, z], [0, ((i * 3) % 5) * 0.04 - 0.08, 0]);
  solid.box(0.24, 0.006, 0.18, RED, [x - width * 0.22, 0.972, z], [0, 0.06, 0]);
  solid.box(0.3, 0.02, 0.3, INK, [x + width * 0.24, 0.8, z]);
  solid.box(0.22, 0.006, 0.16, BLUE, [x + width * 0.24, 0.82, z + 0.02]);
  // Finished bundles, tied, by the door.
  const [rx, rz] = plan.rug;
  for (let b = 0; b < 4; b++) {
    const [dx, dy, dz] = [[-0.5, 0, 0], [0.16, 0, 0.1], [-0.2, 0.3, 0.02], [0.86, 0, -0.2]][b]!;
    solid.at(rx + dx!, dy!, rz + dz!, (b - 1.5) * 0.14);
    for (let i = 0; i < 5; i++) solid.box(0.56, 0.056, 0.42, i % 2 ? '#efe4c8' : PAPER, [((i * 3) % 4) * 0.006, i * 0.058, 0]);
    solid.box(0.03, 0.302, 0.44, RED, [0, 0, 0]);
    solid.box(0.58, 0.302, 0.03, RED, [0, 0.001, 0]);
  }
  solid.at(0, 0, 0);
  return made(solid, calm);
};

const things: StopSet['things'] = {
  press: {
    body(k) {
      k.box(0.52, 0.09, 0.3, INK, [0, 0, 0]);
      k.box(0.4, 0.035, 0.24, PAPER, [0, 0.09, 0.01]);
      for (const s of [-1, 1]) k.box(0.075, 0.5, 0.16, RED, [s * 0.235, 0.04, -0.02]);
      k.box(0.6, 0.11, 0.18, RED, [0, 0.5, -0.02]);
      disc(k, 0.03, 0.02, BRASS, [0, 0.555, 0.07], 8);
    },
    part: {
      at: [0, 0.24, 0],
      swing: [0, -0.1, 0],
      draw(k) {
        k.box(0.38, 0.08, 0.24, STEEL, [0, 0, 0.01]);
        k.cyl(0.035, 0.035, 0.24, STEEL, [0, 0.08, 0], undefined, 10);
        k.box(0.32, 0.035, 0.035, BRASS, [0, 0.2, 0.1]);
        for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.036, 8, 6), INK, [s * 0.17, 0.218, 0.1]);
      },
    },
  },
  roller: {
    body(k) {
      k.box(0.6, 0.035, 0.28, '#dfe4ea', [0, 0, 0]);
      k.box(0.34, 0.01, 0.2, BLUE, [-0.1, 0.035, 0.01]);
    },
    part: {
      at: [-0.02, 0.15, 0.03],
      swing: [0.16, 0, 0],
      draw(k) {
        k.add(new THREE.CylinderGeometry(0.105, 0.105, 0.4, 20).rotateZ(Math.PI / 2), '#2f7f9e');
        for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12).rotateZ(Math.PI / 2), INK, [s * 0.21, 0, 0]);
        for (const s of [-1, 1]) k.box(0.024, 0.2, 0.024, STEEL, [s * 0.24, 0, 0]);
        k.box(0.5, 0.026, 0.026, STEEL, [0, 0.19, 0]);
        k.cyl(0.036, 0.045, 0.22, RED, [0, 0.21, 0], undefined, 12);
      },
    },
  },
  trimmer: {
    body(k) {
      k.box(0.58, 0.06, 0.3, WOOD, [0, 0, 0]);
      k.box(0.36, 0.05, 0.24, PAPER, [-0.08, 0.06, 0.01]);
      k.box(0.03, 0.03, 0.3, STEEL, [0.14, 0.06, 0]);
      k.box(0.09, 0.14, 0.09, INK, [0.2, 0.06, -0.09]);
    },
    part: {
      at: [0.2, 0.17, 0.06],
      turn: [0, 0, 0.62],
      draw(k) {
        k.add(cut([[0.05, -0.02], [-0.36, 0.26], [-0.38, 0.35], [-0.32, 0.36], [0.05, 0.07]], 0.02, 0.004), '#dfe4ea');
        k.add(new THREE.CapsuleGeometry(0.036, 0.13, 3, 9).rotateZ(1.0), RED, [-0.41, 0.36, 0.01]);
        disc(k, 0.045, 0.03, BRASS, [0, 0.02, 0.01], 12);
      },
    },
  },
};

interface Sheet {
  map: THREE.CanvasTexture;
  ctx: CanvasRenderingContext2D;
}
/** Wheels, and the strip: the sheet you are making stands still in the middle; printed, they all run through with it on. */
const Extra: StopSet['Extra'] = ({ plan, step, show }) => {
  const w = web(plan);
  const gears = useMemo(() => wheels(plan).map(([, , r, teeth, color]) => model((k) => {
    disc(k, r * 0.9, 0.09, color, [0, 0, 0], teeth * 2);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      k.box((Math.PI * r) / teeth, r * 0.17, 0.085, color, [Math.sin(a) * r * 0.86, Math.cos(a) * r * 0.86, 0.045], [0, 0, -a]);
    }
    disc(k, r * 0.68, 0.02, INK, [0, 0, 0.085], 24);
    for (let i = 0; i < 5; i++) k.box(r * 0.17, r * 0.72, 0.03, color, [0, 0, 0.1], [0, 0, (i * Math.PI * 2) / 5]);
    disc(k, r * 0.2, 0.06, BRASS, [0, 0, 0.09], 14);
  })), [plan]);
  // One poster, yours, over and over; and a blank one.
  const [sheet, blank] = useMemo(() => [0, 1].map(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: SHEET.w, height: SHEET.h });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return { map, ctx: canvas.getContext('2d')! };
  }), []) as [Sheet, Sheet];
  const wet = useRef(-9);
  const { inks, title, printed, now } = show!.poster!;
  useEffect(() => {
    drawPoster(sheet.ctx, inks, title);
    sheet.map.needsUpdate = true;
    wet.current = performance.now() / 1000;
  }, [sheet, inks, title]);
  useEffect(() => {
    drawPoster(blank.ctx, [], '');
    blank.map.needsUpdate = true;
  }, [blank]);
  useEffect(() => () => [sheet, blank].forEach(({ map }) => map.dispose()), [sheet, blank]);
  useEffect(() => () => gears.forEach((g) => g.lit.dispose()), [gears]);
  const [turning, running] = [useRef<(THREE.Group | null)[]>([]), useRef<(THREE.Group | null)[]>([])];
  const cell = useRef<THREE.Mesh>(null!);
  const high = w.h * 0.92;
  const wide = (high * SHEET.w) / SHEET.h;
  const gap = wide + 0.05;
  // The one being made hangs over the three things that make it.
  const over = plan.pegs[1]![0];
  const count = Math.ceil((plan.walls[1] - plan.walls[0]) / gap) + 1;
  const first = -Math.ceil((over - plan.walls[0]) / gap);
  useFrame(({ clock }) => {
    const t = reducedMotion() ? 0 : clock.elapsedTime / step / 4;
    // On, and a rest, and on: once there is something to run off.
    const go = printed ? Math.floor(t) + THREE.MathUtils.smoothstep(t % 1, 0, 0.55) : 0;
    const big = wheels(plan)[0]![2];
    turning.current.forEach((g, i) => {
      const r = wheels(plan)[i]![2];
      if (g) g.rotation.z = ((i ? 1 : -1) * go * 0.7 * big) / r + (i ? Math.PI / wheels(plan)[i]![3] : 0);
    });
    const age = performance.now() / 1000 - wet.current;
    running.current.forEach((g, i) => {
      if (!g) return;
      const n = first + ((((i + go) % count) + count) % count);
      g.position.x = over + n * gap;
      // Off the ends of the strip there is no paper.
      g.visible = g.position.x > plan.walls[0] + wide / 2 && g.position.x < plan.walls[1] - wide / 2;
      // The press comes down on it.
      g.scale.setScalar(!printed && !reducedMotion() && i === -first ? 1 - Math.exp(-age * 16) * 0.035 : 1);
    });
    // Where the beat is on the sheet.
    const [cx, cy] = cellOf(now());
    const u = high / SHEET.h;
    cell.current.visible = !printed;
    cell.current.position.set(over + (cx + SHEET.cell / 2 - SHEET.w / 2) * u, w.y + w.h / 2 + (SHEET.h / 2 - cy - SHEET.cell / 2) * u, 0.226);
  });
  return (
    <>
      {gears.map((g, i) => (
        <group key={i} ref={(el) => void (turning.current[i] = el)} position={[wheels(plan)[i]![0], wheels(plan)[i]![1], i ? 0.13 : 0.11]}>
          <mesh geometry={g.lit} receiveShadow><meshStandardMaterial vertexColors flatShading roughness={0.7} /></mesh>
        </group>
      ))}
      {Array.from({ length: count }, (_, i) => (
        <group key={i} ref={(el) => void (running.current[i] = el)} position={[over + (first + i) * gap, w.y + w.h / 2, 0.214]}>
          <mesh>
            <planeGeometry args={[wide, high]} />
            <meshStandardMaterial map={(printed || i === -first ? sheet : blank).map} roughness={0.9} />
          </mesh>
        </group>
      ))}
      <mesh ref={cell}>
        <ringGeometry args={[(high / SHEET.h) * SHEET.cell * 0.42, (high / SHEET.h) * SHEET.cell * 0.5, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color={INK} transparent opacity={0.55} />
      </mesh>
    </>
  );
};

export const printShop: StopSet = { furnish, things, Extra, plan, light: 'paper' };
