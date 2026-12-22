import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { addStride, applyPose } from '@bb/characters';
import { CURB_HEIGHT, resolveCircle } from '@bb/world';
import { winsNeeded } from '@bb/battle';
import { usePlay } from '../play-world';
import { cut, turnTo } from '../battle/transition';
import { live, teleport, useGame } from '../store';
import { palette, PEOPLE_SCALE } from '../palette';
import { audio } from '../sound';
import { useStreetCharacter } from './street-character';

const SPEED = 5.5; // m/s
const RADIUS = 0.52; // half the shoulder width as drawn, so it can't clip into walls
const STRIDE = 2; // metres per two steps: matches the leg swing, so feet don't skate
const keys = new Set<string>();
// Scratch vectors reused every frame (art-threejs: never allocate in the render loop).
const fwd = new THREE.Vector2();
const right = new THREE.Vector2();
const dir = new THREE.Vector2();
const UP = new THREE.Vector3(0, 1, 0);

/** The kid you play: the street version of the `role: 'player'` character, walking with the ground. */
export function Player() {
  const { encounters, layout, spawn, player } = usePlay();
  const built = useStreetCharacter(player, 'idle');
  const gait = useRef({ phase: 0, amount: 0 });
  const ref = useRef<THREE.Group>(null!);
  const discoverTimer = useRef(0);

  useEffect(() => {
    // Dev hook for tools/screenshot.ts (visual-review skill).
    if (import.meta.env.DEV) {
      (window as any).__bb = {
        teleport,
        player: () => ({ ...live.player }),
        encounters: encounters.map((e) => ({ id: e.id, at: e.at })),
        spawn,
        // Put a battle's camera move at any point: `cut.skip = true` arrives at once.
        cut,
      };
    }
  }, [encounters, spawn]);

  useEffect(() => {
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
      keys.clear();
    };
  }, []);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = live.player;
    const { target, setTarget, battle } = useGame.getState();

    // Keyboard moves relative to the camera: "up" walks away from the camera.
    const yaw = live.cameraYaw;
    fwd.set(-Math.sin(yaw), -Math.cos(yaw));
    right.set(Math.cos(yaw), -Math.sin(yaw));
    dir.set(0, 0);
    // Someone is facing you: stand still and look at them.
    const facing = battle ? encounters.find((e) => e.id === battle) : undefined;
    if (facing) p.heading = turnTo(p.heading, Math.atan2(facing.at[0] - p.x, facing.at[1] - p.z), 1 - Math.exp(-dt * 8));
    else {
      if (keys.has('w') || keys.has('arrowup')) dir.add(fwd);
      if (keys.has('s') || keys.has('arrowdown')) dir.sub(fwd);
      if (keys.has('d') || keys.has('arrowright')) dir.add(right);
      if (keys.has('a') || keys.has('arrowleft')) dir.sub(right);
    }
    const run = keys.has('shift') ? 1.6 : 1;

    if (dir.lengthSq() === 0 && target && !facing) {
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
      const travelled = Math.hypot(p.x - before[0]!, p.z - before[1]!);
      moving = travelled > 1e-4;
      const steps = Math.floor(gait.current.phase * 2);
      gait.current.phase += travelled / STRIDE;
      if (Math.floor(gait.current.phase * 2) !== steps) audio.footstep();
      if (moving) useGame.getState().reach('walked');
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
    const step = gait.current;
    step.amount += ((moving ? 1 : 0) - step.amount) * Math.min(1, dt * 14);
    applyPose(built.rig, 'idle', clock.elapsedTime);
    addStride(built.rig, step.phase, step.amount);
    // Ease up and down kerbs.
    g.position.set(p.x, THREE.MathUtils.lerp(g.position.y, onBlock ? CURB_HEIGHT : 0, 1 - Math.exp(-dt * 18)), p.z);
    g.rotation.y = p.heading;

    // Nearest encounter in range drives the interact prompt.
    const near = encounters.find((e) => Math.hypot(e.at[0] - p.x, e.at[1] - p.z) <= e.radius);
    const nearId = near?.id ?? null;
    if (useGame.getState().nearbyEncounter !== nearId) {
      const game = useGame.getState();
      game.setNearby(nearId);
      // Walking up to someone new brings you face to face. Beaten musicians wait to be asked for a rematch.
      if (near && !battle && !game.won.has(near.id) && !winsNeeded(encounters, near, game.won)) game.setBattle(near.id);
    }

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
      <primitive object={built.root} scale={PEOPLE_SCALE} dispose={null} />
      {/* Outside the scaled group: its offset is in world metres. */}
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
