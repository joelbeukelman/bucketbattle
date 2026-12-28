import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { streetGroove } from '@bb/audio';
import { reducedMotion } from '../battle/transition';
import { busk } from '../busk';
import { usePlay } from '../play-world';
import { audio } from '../sound';
import { live, useGame } from '../store';
import { crowd } from './crowd';

/** Everyone on a corner and everyone who follows you. */
const COINS = 12;
/** Seconds a coin is in the air, and between one and the next. */
const FLIGHT = 0.7;
const GAP = 0.07;
/** Where they land: in front of your drums. */
const FRONT = 1.15;
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const turn = new THREE.Euler();
const at = new THREE.Vector3();
const size = new THREE.Vector3();

/** The corner while you busk on it: the crowd watches you, and throws coins. One draw, and only then. */
export function Busking() {
  const id = useGame((s) => s.busking?.id);
  return id ? <Corner id={id} /> : null;
}

function Corner({ id }: { id: string }) {
  const { encounters } = usePlay();
  const corner = encounters.findIndex((e) => e.id === id);
  const groove = useMemo(() => streetGroove(encounters[corner]!.battle.lessons.at(-1)!), [encounters, corner]);
  const coins = useRef<THREE.InstancedMesh>(null!);
  const throwing = useRef({ times: 0, since: 9, from: [] as [number, number, number][] });
  useEffect(() => {
    throwing.current.times = busk.times;
    return () => void (crowd.battle = null);
  }, []);
  useFrame((_, dt) => {
    const now = audio.now();
    crowd.battle = { corner, beats: (now * (busk.song ?? groove).bpm) / 60, cheer: now < busk.cheer };
    const c = throwing.current;
    c.since += Math.min(dt, 0.1);
    if (busk.times !== c.times) {
      c.times = busk.times;
      c.since = 0;
      const people = [...crowd.fans.filter((f) => f.corner === corner), ...crowd.followers].filter((f) => f.here > 0.5);
      // Whoever is nearest pays first.
      const p = live.player;
      people.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      c.from = reducedMotion() ? [] : people.slice(0, Math.min(COINS, busk.paid)).map((f) => [f.x, f.y + 1.3, f.z]);
    }
    const mesh = coins.current;
    mesh.visible = c.since < FLIGHT + GAP * c.from.length;
    if (!mesh.visible) return;
    const p = live.player;
    for (let i = 0; i < COINS; i++) {
      const from = c.from[i];
      const k = (c.since - i * GAP) / FLIGHT;
      const flying = from && k > 0 && k < 1;
      if (flying) {
        const side = ((i % 3) - 1) * 0.22;
        const to = [p.x + Math.sin(p.heading) * FRONT + Math.cos(p.heading) * side, live.ground + 0.1, p.z + Math.cos(p.heading) * FRONT - Math.sin(p.heading) * side] as const;
        at.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + 4 * 1.8 * k * (1 - k), from[2] + (to[2] - from[2]) * k);
      }
      mesh.setMatrixAt(i, m4.compose(at, q.setFromEuler(turn.set(k * 11 + i, i * 1.3, 0)), size.setScalar(flying ? 1 : 0)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={coins} args={[undefined, undefined, COINS]} visible={false} frustumCulled={false}>
      <cylinderGeometry args={[0.2, 0.2, 0.06, 10]} />
      <meshBasicMaterial color="#ffd23f" toneMapped={false} />
    </instancedMesh>
  );
}
