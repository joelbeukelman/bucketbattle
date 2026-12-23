import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mark, Pad } from '@bb/battle';
import type { PlayerDrums } from '../career';
import type { CameraPose } from './transition';
import { restPoint, type PovLayout } from './pov-layout';

/** The last tap on each drum. `time` is `performance.now()`, so the stick answers in the very next frame. */
export interface Tap {
  time: number;
  /** Where on the head it landed: right and towards you, as a share of the radius. */
  at: [number, number];
  /** How it matched the pattern; null when it matched nothing. */
  mark: Mark | null;
}
export type Taps = Record<Pad, Tap>;
export const noTaps = (): Taps => ({ low: { time: -1e6, at: restPoint('low'), mark: null }, high: { time: -1e6, at: restPoint('high'), mark: null } });

const PADS = ['low', 'high'] as const;
/** Radius of a drum in stage metres; how far away it stands follows from how wide it must look. */
const R = 0.17;
const FACETS = 16;

type Row = [r: number, y: number, color: string];
/** Hard-faceted turned shape (C7) from a profile that runs from the middle of the top outwards and down. */
function turned(rows: Row[]) {
  const position: number[] = [];
  const color: number[] = [];
  const c = new THREE.Color();
  const at = ([r, y]: Row, i: number) => {
    const a = (i / FACETS) * Math.PI * 2;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  for (let n = 0; n < rows.length - 1; n++) {
    const [inner, outer] = [rows[n]!, rows[n + 1]!];
    c.set(outer[2]);
    for (let i = 0; i < FACETS; i++) {
      const tris = [[at(inner, i), at(outer, i), at(outer, i + 1)]];
      if (inner[0] > 0) tris.push([at(inner, i), at(outer, i + 1), at(inner, i + 1)]);
      for (const p of tris.flat()) {
        position.push(...p);
        color.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}
const tone = (hex: string, lightness: number) => `#${new THREE.Color(hex).offsetHSL(0, 0, lightness).getHexString()}`;

/** An upturned bucket seen from above: rolled rim, sloping wall, sunken head, steel handle round the shell. */
function bucket(color: string) {
  const [line, steel] = [tone(color, -0.16), '#a3a6ad'];
  return turned([
    [0, -0.1, color], [0.66, -0.1, color], [0.675, -0.085, line], [0.8, -0.075, color], [0.94, -0.005, color], [0.955, 0.005, line], [1, 0, color], [1, -0.05, color],
    [1.045, -0.06, steel], [1.045, -0.085, steel], [0.93, -0.1, steel], [1.0, -0.7, color], [1.09, -0.72, color], [1.1, -0.82, color], [1.03, -0.84, line], [1.1, -1.5, color],
  ]);
}

/** A snare in the drum's own colour, so Low and High stay as easy to tell apart as the buckets. */
function snare(color: string) {
  const [hoop, shell, line] = ['#3f464c', tone(color, -0.1), tone(color, -0.14)];
  const body = turned([
    [0, -0.05, color], [0.7, -0.05, color], [0.715, -0.045, line], [0.93, -0.045, color], [0.94, 0.01, hoop], [1.01, 0.01, hoop], [1.02, -0.1, hoop],
    [0.95, -0.11, hoop], [0.95, -0.52, shell], [1.02, -0.53, hoop], [1.02, -0.64, hoop], [0.6, -0.66, hoop],
  ]);
  const steel = new THREE.Color('#c9ccd2');
  const rods = Array.from({ length: 8 }, (_, i) => {
    const g = new THREE.BoxGeometry(0.045, 0.52, 0.045).toNonIndexed();
    g.deleteAttribute('uv');
    g.translate(0, -0.3, 1.0).rotateY(((i + 0.5) / 8) * Math.PI * 2);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position!.count }, () => steel.toArray()).flat(), 3));
    return g;
  });
  const all = mergeGeometries([body, ...rods]);
  [body, ...rods].forEach((g) => g.dispose());
  return all;
}

/** Tip at the origin, running up +Y towards the hand; one unit is a drum radius. */
function stick({ wood, tip }: PlayerDrums['sticks']) {
  const g = turned([[0, 5.2, wood], [0.052, 5.2, wood], [0.042, 1.2, wood], [0.026, 0.12, wood], [0.04, 0.1, tip], [0.052, 0.04, tip], [0.04, -0.02, tip], [0, -0.04, tip]]);
  return g;
}

/** Height of a stick tip over the head: on it the moment you tap, a quick rebound, then a low hover. */
const bounce = (s: number) => 0.13 * (1 - Math.exp(-s / 0.06)) + 0.5 * (s / 0.08) * Math.exp(1 - s / 0.08);

const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const tip = new THREE.Vector3();
const along = new THREE.Vector3();
const basis = new THREE.Matrix4();
const centre = new THREE.Vector3();
const hand = new THREE.Vector3();
const turn = new THREE.Quaternion();

/** Where the drums start from, measured from the player's eyes: where they
 * play, small enough to be hidden by them. Buckets stand on the ground, a snare is worn. */
const WAIST = { x: 0.09, y: { worn: -0.72, standing: -0.88 }, z: -0.3, scale: 0.45, hand: [0.2, -0.55, -0.05] } as const;

/** Drum positions in stage space, so that from `pose` they cover exactly the areas `layout` asks for. */
function placeDrums(pose: CameraPose, l: PovLayout, aspect: number) {
  const f = pose.target.clone().sub(pose.position).normalize();
  const r = f.clone().cross(UP).normalize();
  const u = r.clone().cross(f);
  const tan = Math.tan(THREE.MathUtils.degToRad(l.fov / 2));
  const depth = R / (l.half * tan * aspect);
  const point = (x: number, y: number, d: number) => pose.position.clone().addScaledVector(f, d).addScaledVector(r, x * tan * aspect * d).addScaledVector(u, y * tan * d);
  return Object.fromEntries(
    PADS.map((pad) => {
      const side = pad === 'low' ? -1 : 1;
      const centre = point(side * l.x, l.y, depth);
      // Tilt the head towards you until it looks `ratio` as tall as it is wide.
      const toEye = pose.position.clone().sub(centre).normalize();
      const across = u.clone().addScaledVector(toEye, -u.dot(toEye)).normalize();
      const normal = toEye.multiplyScalar(l.ratio).addScaledVector(across, Math.sqrt(1 - l.ratio ** 2));
      const right = r.clone().addScaledVector(normal, -r.dot(normal)).normalize();
      const turn = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(right, normal, right.clone().cross(normal)));
      // The hand is just out of the picture, past the bottom corner, high enough that the stick clears the rim.
      return [pad, { centre, turn, hand: point(side * 0.95, -1.5, depth * 0.45) }];
    }),
  ) as Record<Pad, { centre: THREE.Vector3; turn: THREE.Quaternion; hand: THREE.Vector3 }>;
}

/**
 * First person: your two drums and your sticks. `shown` (0 to 1) grows them from the ones at the
 * player's waist into the big ones in front of you, as the camera arrives.
 */
export function Kit({ drums: mine, pose, layout, taps, shown }: { drums: PlayerDrums; pose: CameraPose; layout: PovLayout; taps: MutableRefObject<Taps>; shown: () => number }) {
  const aspect = useThree((s) => s.size.width / s.size.height);
  const spots = useMemo(() => placeDrums(pose, layout, aspect), [pose, layout, aspect]);
  const root = useRef<THREE.Group>(null!);
  const drums = useRef<Partial<Record<Pad, THREE.Group>>>({});
  const sticks = useRef<Partial<Record<Pad, THREE.Mesh>>>({});
  const shades = useRef<Partial<Record<Pad, THREE.Mesh>>>({});
  const ripples = useRef<Partial<Record<Pad, THREE.Mesh>>>({});

  const { kind, colors, sticks: look } = mine;
  const worn = kind === 'snare' || kind === 'marching-snare';
  const made = useMemo(() => {
    const shape = worn ? snare : bucket;
    const drum = (pad: Pad) => ({ geometry: shape(colors[pad]), material: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, emissive: colors[pad], emissiveIntensity: 0 }) });
    return { low: drum('low'), high: drum('high'), stick: stick(look), wood: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: look.id === 'gold' ? 0.35 : 0.8, ...(look.glow && { emissive: look.wood, emissiveIntensity: look.glow }) }) };
  }, [worn, colors.low, colors.high, look]);
  useEffect(
    () => () => {
      for (const pad of PADS) {
        made[pad].geometry.dispose();
        made[pad].material.dispose();
      }
      made.stick.dispose();
      made.wood.dispose();
    },
    [made],
  );

  useFrame(() => {
    const k = shown();
    root.current.visible = k > 0;
    if (k <= 0) return;
    const size = R * THREE.MathUtils.lerp(WAIST.scale, 1, k);
    const now = performance.now();
    for (const pad of PADS) {
      const { time, at, mark } = taps.current[pad];
      const spot = spots[pad];
      const side = pad === 'low' ? -1 : 1;
      centre.set(side * WAIST.x, worn ? WAIST.y.worn : WAIST.y.standing, WAIST.z).add(pose.position).lerp(spot.centre, k);
      hand.set(side * WAIST.hand[0], WAIST.hand[1], WAIST.hand[2]).add(pose.position).lerp(spot.hand, k);
      turn.identity().slerp(spot.turn, k);
      const s = Math.max(0, now - time) / 1000;
      basis.makeRotationFromQuaternion(turn).extractBasis(X, Y, Z);
      const drum = drums.current[pad]!;
      const dip = Math.exp(-s / 0.06) * 0.05;
      drum.position.copy(centre).addScaledVector(Y, -dip * size);
      drum.quaternion.copy(turn);
      drum.scale.setScalar(size);
      made[pad].material.emissiveIntensity = Math.exp(-s / 0.09) * 0.45;

      // The stick lands where you tapped, then drifts back to where it waits.
      const rest = restPoint(pad);
      const back = THREE.MathUtils.smoothstep(s, 0.18, 0.6);
      const u = THREE.MathUtils.lerp(at[0], rest[0], back);
      const v = THREE.MathUtils.lerp(at[1], rest[1], back);
      const height = bounce(s) - 0.05 - dip;
      tip.copy(centre).addScaledVector(X, u * size).addScaledVector(Z, v * size).addScaledVector(Y, height * size);
      const m = sticks.current[pad]!;
      m.position.copy(tip);
      m.scale.setScalar(size);
      m.quaternion.setFromUnitVectors(UP, along.subVectors(hand, tip).normalize());

      const shadow = shades.current[pad]!;
      shadow.position.set(u + height * 0.25, -0.088, v + height * 0.1);
      shadow.scale.setScalar(0.09 + Math.max(0, height) * 0.2);
      (shadow.material as THREE.MeshBasicMaterial).opacity = 0.34 / (1 + Math.max(0, height) * 4);

      const ripple = ripples.current[pad]!;
      const grow = s / 0.32;
      ripple.visible = grow < 1;
      ripple.position.set(at[0], -0.08, at[1]);
      ripple.scale.setScalar(0.08 + (1 - (1 - Math.min(1, grow)) ** 2) * (mark === 'perfect' ? 0.42 : 0.3));
      (ripple.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - grow) * (mark === 'perfect' ? 1 : mark === 'good' ? 0.75 : 0.3);
    }
  });

  return (
    <group ref={root} visible={false}>
      {PADS.map((pad) => (
        <group key={pad}>
          <group ref={(o) => void (drums.current[pad] = o!)}>
            <mesh geometry={made[pad].geometry} material={made[pad].material} frustumCulled={false} />
            <mesh ref={(o) => void (shades.current[pad] = o!)} rotation-x={-Math.PI / 2}>
              <circleGeometry args={[1, 12]} />
              <meshBasicMaterial color="#1d1d22" transparent depthWrite={false} />
            </mesh>
            <mesh ref={(o) => void (ripples.current[pad] = o!)} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[0.8, 1, 24]} />
              <meshBasicMaterial color="#ffffff" transparent depthWrite={false} toneMapped={false} />
            </mesh>
          </group>
          <mesh ref={(o) => void (sticks.current[pad] = o!)} geometry={made.stick} material={made.wood} frustumCulled={false} />
        </group>
      ))}
    </group>
  );
}
