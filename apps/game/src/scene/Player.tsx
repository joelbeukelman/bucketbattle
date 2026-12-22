import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CURB_HEIGHT, resolveCircle } from '@bb/world';
import { encounters, layout, playerCharacter, spawn, world } from '../world-data';
import { live, useGame } from '../store';
import { palette } from '../palette';
import { applyPose, BONES } from '@bb/characters';
import { audio } from '../sound';
import { useCharacter } from './Character';

const SPEED = 5.5; // m/s
const RADIUS = 0.4;
const keys = new Set<string>();
// Scratch vectors reused every frame (art-threejs: never allocate in the render loop).
const fwd = new THREE.Vector2();
const right = new THREE.Vector2();
const dir = new THREE.Vector2();
const UP = new THREE.Vector3(0, 1, 0);
const rest = BONES.map(() => new THREE.Quaternion());

/** The player in the map rendition (C4). The model is a stand-in until the player character is designed. */
export function Player() {
  const built = useCharacter(playerCharacter, 'map', 'idle');
  const gait = useRef({ blend: 0, phase: 0 });
  const ref = useRef<THREE.Group>(null!);
  const discoverTimer = useRef(0);

  useEffect(() => {
    live.player.x = spawn[0];
    live.player.z = spawn[1];
    live.player.heading = THREE.MathUtils.degToRad(world.spawn.facing);
    // Dev hook for tools/screenshot.ts (visual-review skill).
    if (import.meta.env.DEV) {
      (window as any).__bb = {
        teleport: (x: number, z: number) => Object.assign(live.player, { x, z }),
        player: () => ({ ...live.player }),
        encounters: encounters.map((e) => ({ id: e.id, at: e.at })),
        spawn,
      };
    }
    const down = (e: KeyboardEvent) => {
      keys.add(e.key.toLowerCase());
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) useGame.getState().setTarget(null);
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const clear = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = live.player;
    const { target, setTarget } = useGame.getState();

    // Keyboard moves relative to the camera: "up" walks away from the camera.
    const yaw = live.cameraYaw;
    fwd.set(-Math.sin(yaw), -Math.cos(yaw));
    right.set(Math.cos(yaw), -Math.sin(yaw));
    dir.set(0, 0);
    if (keys.has('w') || keys.has('arrowup')) dir.add(fwd);
    if (keys.has('s') || keys.has('arrowdown')) dir.sub(fwd);
    if (keys.has('d') || keys.has('arrowright')) dir.add(right);
    if (keys.has('a') || keys.has('arrowleft')) dir.sub(right);
    const run = keys.has('shift') ? 1.6 : 1;

    if (dir.lengthSq() === 0 && target) {
      dir.set(target[0] - p.x, target[1] - p.z);
      if (dir.length() < 0.3) {
        setTarget(null);
        dir.set(0, 0);
      }
    }

    let moving = false;
    if (dir.lengthSq() > 0) {
      dir.normalize().multiplyScalar(SPEED * run * dt);
      const before = [p.x, p.z];
      [p.x, p.z] = resolveCircle(p.x + dir.x, p.z + dir.y, RADIUS, layout.colliders, layout.bounds);
      moving = Math.hypot(p.x - before[0]!, p.z - before[1]!) > 1e-4;
      const want = Math.atan2(dir.x, dir.y);
      let delta = want - p.heading;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      p.heading += delta * Math.min(1, dt * 12);
      // Stuck against a wall while tap-moving: give up instead of grinding.
      if (!moving && target) setTarget(null);
    }

    // Step up onto block islands.
    const onBlock = layout.blocks.some((b) => p.x >= b.outer.x && p.x <= b.outer.x + b.outer.w && p.z >= b.outer.z && p.z <= b.outer.z + b.outer.d);
    const g = ref.current;
    const w = gait.current;
    w.blend += ((moving ? 1 : 0) - w.blend) * (1 - Math.exp(-dt * 12));
    if (moving) {
      const before = Math.floor(w.phase / Math.PI);
      w.phase += dt * 13 * run;
      if (Math.floor(w.phase / Math.PI) !== before) audio.footstep();
    }
    // Blend idle → walk so starts and stops don't snap.
    applyPose(built.rig, 'idle', clock.elapsedTime);
    if (w.blend > 0.01) {
      BONES.forEach((b, i) => rest[i]!.copy(built.rig[b].quaternion));
      applyPose(built.rig, 'walk', clock.elapsedTime, { phase: w.phase });
      BONES.forEach((b, i) => built.rig[b].quaternion.slerp(rest[i]!, 1 - w.blend));
    }
    const ground = onBlock ? CURB_HEIGHT : 0;
    g.position.set(p.x, THREE.MathUtils.lerp(g.position.y, ground, 1 - Math.exp(-dt * 18)), p.z);
    g.rotation.y = p.heading;

    // Nearest encounter in range drives the interact prompt.
    const near = encounters.find((e) => Math.hypot(e.at[0] - p.x, e.at[1] - p.z) <= e.radius);
    const nearId = near?.id ?? null;
    if (useGame.getState().nearbyEncounter !== nearId) useGame.getState().setNearby(nearId);

    // Reveal blocks around the player on the map (fog of war, W8).
    discoverTimer.current -= dt;
    if (discoverTimer.current <= 0) {
      discoverTimer.current = 0.5;
      const keysNear = layout.blocks
        .filter((b) => Math.hypot(b.outer.x + b.outer.w / 2 - p.x, b.outer.z + b.outer.d / 2 - p.z) < 60)
        .map((b) => `${b.row},${b.col}`);
      useGame.getState().discover(keysNear);
    }
  });

  return (
    <group ref={ref}>
      <primitive object={built.root} dispose={null} scale={1.2} />
      <TargetMarker />
    </group>
  );
}

/** Small ring where a tap-to-move is heading. Rendered in world space. */
function TargetMarker() {
  const ref = useRef<THREE.Mesh>(null!);
  useFrame(() => {
    const t = useGame.getState().target;
    const m = ref.current;
    m.visible = !!t;
    if (t && m.parent) {
      m.position.set(t[0] - live.player.x, 0.05, t[1] - live.player.z).applyAxisAngle(UP, -m.parent.rotation.y);
      m.position.y = 0.2 - m.parent.position.y;
    }
  });
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[0.35, 0.5, 24]} />
      <meshBasicMaterial color={palette.accent} transparent opacity={0.9} />
    </mesh>
  );
}
