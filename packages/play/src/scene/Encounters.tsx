import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { addGroove, applyPose, createLife, setSticks, type Gesture } from '@bb/characters';
import { handLift, hitsBetween, streetGroove } from '@bb/audio';
import { winsNeeded } from '@bb/battle';
import { CURB_HEIGHT } from '@bb/world';
import { usePlay, type PlacedEncounter } from '../play-world';
import { cut, ramp } from '../battle/transition';
import { palette, PEOPLE_SCALE } from '../palette';
import { quality } from '../quality';
import { audio } from '../sound';
import { live, useGame } from '../store';
import { useStreetCharacter } from './street-character';

/**
 * Musicians on the street: the studio's map-rendition models (ADR-0002) playing to the audio clock, with a
 * pulsing ring + light pool so they read at overview zoom (W2). Bosses get a red ring, and wait with their
 * drum beside them until they unlock.
 */
export function Encounters() {
  const { encounters } = usePlay();
  const won = useGame((s) => s.won);
  return (
    <>
      {encounters.map((e, i) => (
        // Not by id: that changes with the tier, and the same people keep standing there.
        <Performer key={i} encounter={e} locked={winsNeeded(encounters, e, won) > 0} />
      ))}
    </>
  );
}

/** Game only: you hear whoever is nearest and playing, louder as you walk up. */
export function StreetBand() {
  const { encounters } = usePlay();
  const grooves = useMemo(() => new Map(encounters.map((e) => [e.id, streetGroove(e.battle.lessons.at(-1)!)])), [encounters]);
  const playing = useRef<string | null>(null);
  useEffect(() => () => audio.setBand(null), []);
  useEffect(() => void (playing.current = null), [grooves]);
  useFrame(() => {
    const { won } = useGame.getState();
    let best: PlacedEncounter | null = null;
    let nearest = Infinity;
    for (const e of encounters) {
      if (winsNeeded(encounters, e, won)) continue;
      const d = Math.hypot(live.player.x - e.at[0], live.player.z - e.at[1]);
      if (d < nearest) [best, nearest] = [e, d];
    }
    if (best && best.id !== playing.current) {
      playing.current = best.id;
      audio.setBand(grooves.get(best.id)!, best.character.instrument.kind);
    }
    // They stop playing to face you.
    audio.setBandLevel(Math.max(0, 1 - nearest / 38) ** 1.6 * (1 - ramp(cut.zoom, 0, 0.5)));
  });
  return null;
}

/** Bosses you can't battle yet have time on their hands. */
const WAITING: Gesture[] = ['peek', 'shoes', 'stretch', 'shrug'];
const NOTES = 36;
/** Everywhere a musician's notes drift, so they are skipped off screen. */
const NOTE_SPACE = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 5);
const NOTE_COLORS = ['#ff8a3a', '#ffd23f', '#4fd6c8', '#ff6f91'].map((c) => new THREE.Color(c));
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e3 = new THREE.Euler();
const p3 = new THREE.Vector3();
const s3 = new THREE.Vector3();

function Performer({ encounter, locked }: { encounter: PlacedEncounter; locked: boolean }) {
  const { id, at, facing, boss, battle } = encounter;
  const built = useStreetCharacter(encounter.character, locked ? 'idle' : 'drum');
  const groove = useMemo(() => streetGroove(battle.lessons.at(-1)!), [battle]);
  const life = useMemo(() => Object.assign(createLife(built.rig, encounter.character.id), { fidgets: locked ? WAITING : [] }), [built]);
  const met = useRef(false);
  const ring = useRef<THREE.Mesh>(null!);
  const pool = useRef<THREE.Mesh>(null!);
  const notes = useRef<THREE.InstancedMesh>(null!);
  const noteGeo = useMemo(noteGeometry, []);
  useEffect(() => () => noteGeo.dispose(), [noteGeo]);
  const state = useRef({ last: -1, pulse: 0, next: 0, parts: Array.from({ length: NOTES }, () => ({ age: 9, x: 0, z: 0, spin: 0, side: 0 })) });
  const heading = THREE.MathUtils.degToRad(facing);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const s = state.current;
    const now = audio.now();
    if (s.last < 0 || now - s.last > 0.5 || now < s.last) s.last = now;
    const near = useGame.getState().nearbyEncounter === id;

    // Everything below reacts to the same hits the player hears.
    const particles = quality().particles;
    for (const { hit } of locked ? [] : hitsBetween(groove, s.last, now)) {
      s.pulse = Math.max(s.pulse, hit.loudness);
      if ((hit.loudness === 1 || (near && particles === 1)) && (particles === 1 || (particles > 0 && s.next % 2 === 0))) {
        const n = s.parts[s.next % NOTES]!;
        Object.assign(n, { age: 0, x: (hit.hand === 'L' ? 0.3 : -0.3) + Math.sin(s.next * 2.1) * 0.2, z: 0.6, spin: s.next * 1.7, side: Math.sin(s.next * 3.7) });
      }
      s.next++;
    }
    s.last = now;
    s.pulse *= Math.exp(-dt * 7);

    applyPose(built.rig, locked ? 'idle' : 'drum', t);
    if (!locked) {
      setSticks(built.rig, handLift(groove, 'L', now), handLift(groove, 'R', now));
      addGroove(built.rig, (now * groove.bpm) / 60, 0.7);
      built.rig.Head.rotation.x += s.pulse * 0.1;
    }
    // Notices you: turns the head toward the player when they come close.
    let want = Math.atan2(live.player.x - at[0], live.player.z - at[1]) - heading;
    want = THREE.MathUtils.clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1, 1);
    if (near && !met.current) life.play(locked ? 'shrug' : 'nod');
    met.current = near;
    life.mood = near ? 'happy' : locked ? 'rest' : 'groove';
    life.step(dt, { look: near ? { yaw: want, pitch: 0 } : null });
    built.rig.Head.rotation.x -= 0.16; // The camera looks down; lift the chin so the face reads.

    const wave = (t * 0.7) % 1;
    ring.current.scale.setScalar(1 + wave * (near ? 1 : 0.6));
    (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - wave) * (near ? 0.8 : 0.45);
    pool.current.scale.setScalar(1 + s.pulse * 0.08);
    (pool.current.material as THREE.MeshBasicMaterial).opacity = 0.16 + s.pulse * 0.16;

    notes.current.visible = s.parts.some((n) => n.age < 1.7);
    s.parts.forEach((n, i) => {
      n.age += Math.min(rawDt, 1); // Real time, or notes pile up on slow devices.
      const k = Math.min(1, n.age / 1.7);
      const size = k >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.08)) * 0.55;
      m4.compose(p3.set(n.x * 1.6 + n.side * k * 1.5 + Math.sin(n.age * 3 + n.spin) * 0.12, 1.6 + k * 2.6, n.z), q.setFromEuler(e3.set(0, Math.PI / 4 - heading, Math.sin(n.age * 2.4 + n.spin) * 0.35)), s3.setScalar(Math.max(0, size)));
      notes.current.setMatrixAt(i, m4);
      notes.current.setColorAt(i, NOTE_COLORS[i % NOTE_COLORS.length]!);
    });
    notes.current.instanceMatrix.needsUpdate = true;
    if (notes.current.instanceColor) notes.current.instanceColor.needsUpdate = true;
  });

  return (
    <group position={[at[0], CURB_HEIGHT, at[1]]} rotation-y={heading}>
      <primitive object={built.root} dispose={null} scale={PEOPLE_SCALE} position-y={0.06} />
      {/* Warm light pool faked with an additive disc: a real point light costs every lit pixel. */}
      <mesh ref={pool} rotation-x={-Math.PI / 2} position={[0, 0.095, 0.3]}>
        <circleGeometry args={[2.1, 32]} />
        <meshBasicMaterial color={boss ? palette.boss : '#ffb347'} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={ring} visible={!locked} rotation-x={-Math.PI / 2} position={[0, 0.1, 0.3]}>
        <ringGeometry args={[1.7, 1.8, 40]} />
        <meshBasicMaterial color={boss ? palette.boss : palette.accent} transparent depthWrite={false} />
      </mesh>
      <instancedMesh ref={notes} args={[noteGeo, undefined, NOTES]} boundingSphere={NOTE_SPACE}>
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}

/** Flat eighth note, ~1 unit tall. */
function noteGeometry() {
  const s = new THREE.Shape();
  s.absellipse(-0.14, -0.42, 0.24, 0.17, 0, Math.PI * 2, false, 0.35);
  const stem = new THREE.Shape([new THREE.Vector2(0, -0.4), new THREE.Vector2(0.09, -0.4), new THREE.Vector2(0.09, 0.28), new THREE.Vector2(0.44, 0.08), new THREE.Vector2(0.44, 0.24), new THREE.Vector2(0.09, 0.52), new THREE.Vector2(0, 0.52)]);
  return new THREE.ShapeGeometry([s, stem], 6);
}
