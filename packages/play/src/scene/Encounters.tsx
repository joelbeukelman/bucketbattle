import { cloneElement, forwardRef, useEffect, useMemo, useRef, type MutableRefObject, type ReactElement } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { addGroove, applyPose, createLife, playSticks, type Gesture } from '@bb/characters';
import { strokeAt, hitsBetween, streetGroove } from '@bb/audio';
import { winsNeeded } from '@bb/battle';
import { CURB_HEIGHT } from '@bb/world';
import { usePlay, type PlacedEncounter } from '../play-world';
import { cut, ramp, turnTo } from '../battle/transition';
import { palette, PEOPLE_SCALE } from '../palette';
import { quality } from '../quality';
import { audio } from '../sound';
import { live, occupied, useGame } from '../store';
import { useStreetCharacter } from './street-character';
import { busk, canPerform, PERFORM_REACH, performSpot } from '../busk';
import { stageSpot } from '../battle/stage-layout';

/**
 * Musicians on the street: the studio's map-rendition models (ADR-0002) playing to the audio clock, with a
 * pulsing ring + light pool so they read at overview zoom (W2). Bosses get a red ring, and wait with their
 * drum beside them until they unlock.
 */
export function Encounters() {
  const { encounters, places } = usePlay();
  const won = useGame((s) => s.won);
  const pools = useRef<THREE.InstancedMesh>(null!);
  const rings = useRef<THREE.InstancedMesh>(null!);
  return (
    <>
      {/* Warm light pools faked with additive discs, not a real light, which costs every lit pixel. All in one draw, and the rings in another. */}
      {/* After the musicians' come their performing spots, and the doors' rings sit between the two. */}
      <Discs ref={pools} count={encounters.length * 2} geometry={<circleGeometry args={[2.1, 32]} />} blending={THREE.AdditiveBlending} />
      <Discs ref={rings} count={encounters.length * 2 + places.length} geometry={<ringGeometry args={[1.7, 1.8, 40]} />} blending={THREE.NormalBlending} />
      {encounters.map((e, i) => (
        // Not by id: that changes with the tier, and the same people keep standing there.
        <Performer key={i} index={i} pools={pools} rings={rings} encounter={e} locked={winsNeeded(encounters, e, won) > 0} />
      ))}
      {places.map((p, i) => (
        <DoorRing key={p.id} index={encounters.length + i} rings={rings} at={p.at} id={p.id} />
      ))}
      {encounters.map((e, i) => (
        <PerformSpot key={i} ring={encounters.length + places.length + i} pool={encounters.length + i} rings={rings} pools={pools} encounter={e} />
      ))}
    </>
  );
}

/** The way in: a small ring on the pavement, in the same draw as the musicians'. */
function DoorRing({ index, rings, at, id }: { index: number; rings: MutableRefObject<THREE.InstancedMesh>; at: [number, number]; id: string }) {
  useFrame(({ clock }) => {
    const near = useGame.getState().nearbyPlace === id;
    const wave = (clock.elapsedTime * 0.5) % 1;
    const mesh = rings.current;
    mesh.setMatrixAt(index, m4.compose(p3.set(at[0], CURB_HEIGHT + 0.1, at[1]), q.setFromEuler(e3.set(-Math.PI / 2, 0, 0)), s3.setScalar(0.38 + wave * (near ? 0.3 : 0.16))));
    mesh.setColorAt(index, tint.set(palette.door));
    const alpha = mesh.geometry.attributes.aOpacity as THREE.InstancedBufferAttribute;
    alpha.setX(index, (1 - wave) * 0.9);
    for (const a of [mesh.instanceMatrix, mesh.instanceColor!, alpha]) a.needsUpdate = true;
  });
  return null;
}

/** Radius of a performing spot's ring and glow, in metres: room to stand with your drums. */
const SPOT = 1.1;

/**
 * Where you can street perform (ADR-0022): a steady ring of light on the pavement beside every musician you have beaten, with a warm pool
 * that breathes, so it reads as a place to stand rather than one more musician's ring. Standing on it after tapping it starts the set.
 */
function PerformSpot({ ring, pool, rings, pools, encounter }: { ring: number; pool: number; rings: MutableRefObject<THREE.InstancedMesh>; pools: MutableRefObject<THREE.InstancedMesh>; encounter: PlacedEncounter }) {
  const { encounters } = usePlay();
  const at = useMemo(() => performSpot(encounter), [encounter]);
  useFrame(({ clock }) => {
    const game = useGame.getState();
    const open = canPerform(encounters, encounter, game.won) && !occupied(game);
    const on = open && Math.hypot(live.player.x - at[0], live.player.z - at[1]) < PERFORM_REACH;
    if (game.toPerform === encounter.id) {
      if (on) game.setBusking(encounter.id);
      // Walked off somewhere else, or never got there.
      else if (!game.target || !open) useGame.setState({ toPerform: null });
    }
    const breath = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.2);
    const place = (mesh: THREE.InstancedMesh, index: number, height: number, scale: number, color: string, opacity: number) => {
      mesh.setMatrixAt(index, m4.compose(p3.set(at[0], CURB_HEIGHT + height, at[1]), q.setFromEuler(e3.set(-Math.PI / 2, 0, 0)), s3.setScalar(scale)));
      mesh.setColorAt(index, tint.set(color));
      const alpha = mesh.geometry.attributes.aOpacity as THREE.InstancedBufferAttribute;
      alpha.setX(index, open ? opacity : 0);
      for (const a of [mesh.instanceMatrix, mesh.instanceColor!, alpha]) a.needsUpdate = true;
    };
    // The ring stays put, a little fuller when you stand on it; only the pool inside moves.
    place(rings.current, ring, 0.11, (SPOT / 1.75) * (on ? 1.06 : 1), palette.accent, on ? 1 : 0.85);
    place(pools.current, pool, 0.1, (SPOT / 2.1) * 0.95, palette.accent, on ? 0.34 : 0.14 + breath * 0.14);
  });
  return null;
}

/** Game only: you hear whoever is nearest and playing, louder as you walk up. */
export function StreetBand() {
  const { encounters } = usePlay();
  const grooves = useMemo(() => new Map(encounters.map((e) => [e.id, streetGroove(e.battle.lessons.at(-1)!)])), [encounters]);
  const playing = useRef<object | null>(null);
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
    // Street performing with them, they play their song and its band (ADR-0023).
    const song = best && useGame.getState().busking?.id === best.id ? busk.song : null;
    const groove = best ? (song ?? grooves.get(best.id)!) : null;
    if (best && groove && groove !== playing.current) {
      playing.current = groove;
      audio.setBand(groove, best.character.instrument.kind);
    }
    // They stop playing to face you, and play under you when you busk with them.
    const under = useGame.getState().busking ? 0.6 : 1;
    audio.setBandLevel(Math.max(0, 1 - nearest / 38) ** 1.6 * (1 - ramp(cut.zoom, 0, 0.5)) * under);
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
const tint = new THREE.Color();

function Performer({ index, pools, rings, encounter, locked }: { index: number; pools: MutableRefObject<THREE.InstancedMesh>; rings: MutableRefObject<THREE.InstancedMesh>; encounter: PlacedEncounter; locked: boolean }) {
  const { id, at, facing, boss, battle } = encounter;
  const { encounters } = usePlay();
  const built = useStreetCharacter(encounter.character, locked ? 'idle' : 'drum');
  const groove = useMemo(() => streetGroove(battle.lessons.at(-1)!), [battle]);
  const life = useMemo(() => Object.assign(createLife(built.rig, encounter.character.id), { fidgets: locked ? WAITING : [] }), [built]);
  const met = useRef(false);
  const notes = useRef<THREE.InstancedMesh>(null!);
  const noteGeo = useMemo(noteGeometry, []);
  useEffect(() => () => noteGeo.dispose(), [noteGeo]);
  const state = useRef({ last: -1, pulse: 0, next: 0, parts: Array.from({ length: NOTES }, () => ({ age: 9, x: 0, z: 0, spin: 0, side: 0 })) });
  const heading = THREE.MathUtils.degToRad(facing);
  const stage = useMemo(() => stageSpot(encounter), [encounter]);
  const body = useRef<THREE.Group>(null!);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const s = state.current;
    const now = audio.now();
    if (s.last < 0 || now - s.last > 0.5 || now < s.last) s.last = now;
    const near = useGame.getState().nearbyEncounter === id;
    // Street performing beside you, they play their song (ADR-0023) and turn with you to face the crowd.
    const performing = useGame.getState().busking?.id === id;
    const playing = (performing && busk.song) || groove;
    const face = performing ? stage.yaw + Math.PI : heading;
    const turned = (body.current.rotation.y = turnTo(body.current.rotation.y, face, 1 - Math.exp(-dt * 5)));

    // Everything below reacts to the same hits the player hears.
    const particles = quality().particles;
    for (const { hit } of locked ? [] : hitsBetween(playing, s.last, now)) {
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
      playSticks(built.rig, strokeAt(playing, 'L', now), strokeAt(playing, 'R', now));
      addGroove(built.rig, (now * playing.bpm) / 60, 0.7);
    }
    // Notices you: turns the head toward the player when they come close.
    let want = Math.atan2(live.player.x - at[0], live.player.z - at[1]) - turned;
    want = THREE.MathUtils.clamp(Math.atan2(Math.sin(want), Math.cos(want)), -1, 1);
    if (near && !met.current) life.play(locked ? 'shrug' : 'nod');
    met.current = near;
    life.mood = near ? 'happy' : locked ? 'rest' : 'groove';
    life.step(dt, { look: near ? { yaw: want, pitch: 0 } : null, music: locked ? null : { beats: (now * playing.bpm) / 60, amount: near ? 0.6 : 1 } });
    built.rig.Head.rotation.x -= 0.16; // The camera looks down; lift the chin so the face reads.

    const wave = (t * 0.7) % 1;
    const place = (mesh: THREE.InstancedMesh, height: number, scale: number, color: string, opacity: number) => {
      mesh.setMatrixAt(index, m4.compose(p3.set(at[0] + Math.sin(heading) * 0.3, CURB_HEIGHT + height, at[1] + Math.cos(heading) * 0.3), q.setFromEuler(e3.set(-Math.PI / 2, 0, 0)), s3.setScalar(scale)));
      mesh.setColorAt(index, tint.set(color));
      const alpha = mesh.geometry.attributes.aOpacity as THREE.InstancedBufferAttribute;
      alpha.setX(index, opacity);
      for (const a of [mesh.instanceMatrix, mesh.instanceColor!, alpha]) a.needsUpdate = true;
    };
    // Where their performing spot shows beside them (ADR-0022), their own ring steps back so the two don't read as one.
    const spot = canPerform(encounters, encounter, useGame.getState().won);
    place(rings.current, 0.1, 1 + wave * (near ? 1 : 0.6), boss ? palette.boss : palette.accent, locked ? 0 : (1 - wave) * (near ? 0.8 : 0.45) * (spot ? 0.35 : 1));
    place(pools.current, 0.095, 1 + s.pulse * 0.08, boss ? palette.boss : '#ffb347', 0.16 + s.pulse * 0.16);

    notes.current.visible = s.parts.some((n) => n.age < 1.7);
    s.parts.forEach((n, i) => {
      n.age += Math.min(rawDt, 1); // Real time, or notes pile up on slow devices.
      const k = Math.min(1, n.age / 1.7);
      const size = k >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.08)) * 0.55;
      m4.compose(p3.set(n.x * 1.6 + n.side * k * 1.5 + Math.sin(n.age * 3 + n.spin) * 0.12, 1.6 + k * 2.6, n.z), q.setFromEuler(e3.set(0, Math.PI / 4 - turned, Math.sin(n.age * 2.4 + n.spin) * 0.35)), s3.setScalar(Math.max(0, size)));
      notes.current.setMatrixAt(i, m4);
      notes.current.setColorAt(i, NOTE_COLORS[i % NOTE_COLORS.length]!);
    });
    notes.current.instanceMatrix.needsUpdate = true;
    if (notes.current.instanceColor) notes.current.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={body} position={[at[0], CURB_HEIGHT, at[1]]} rotation-y={heading}>
      <primitive object={built.root} dispose={null} scale={PEOPLE_SCALE} position-y={0.06} />
      <instancedMesh ref={notes} args={[noteGeo, undefined, NOTES]} boundingSphere={NOTE_SPACE}>
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}

/** One flat shape per musician, each with its own colour and opacity, in one draw. */
const Discs = forwardRef<THREE.InstancedMesh, { count: number; geometry: ReactElement; blending: THREE.Blending }>(({ count, geometry, blending }, ref) => {
  const material = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ transparent: true, blending, depthWrite: false });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOpacity;\nvarying float vOpacity;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOpacity = aOpacity;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOpacity;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vOpacity;');
    };
    return m;
  }, [blending]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} material={material} frustumCulled={false}>
      {cloneElement(geometry, {}, <instancedBufferAttribute attach="attributes-aOpacity" args={[new Float32Array(count), 1]} />)}
    </instancedMesh>
  );
});

/** Flat eighth note, ~1 unit tall. */
function noteGeometry() {
  const s = new THREE.Shape();
  s.absellipse(-0.14, -0.42, 0.24, 0.17, 0, Math.PI * 2, false, 0.35);
  const stem = new THREE.Shape([new THREE.Vector2(0, -0.4), new THREE.Vector2(0.09, -0.4), new THREE.Vector2(0.09, 0.28), new THREE.Vector2(0.44, 0.08), new THREE.Vector2(0.44, 0.24), new THREE.Vector2(0.09, 0.52), new THREE.Vector2(0, 0.52)]);
  return new THREE.ShapeGeometry([s, stem], 6);
}
