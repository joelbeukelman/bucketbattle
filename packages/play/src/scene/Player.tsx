import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { addStride, applyPose, createLife, type Gesture } from '@bb/characters';
import { CURB_HEIGHT, resolveCircle } from '@bb/world';
import { winsNeeded } from '@bb/battle';
import { usePlay } from '../play-world';
import { cut, turnTo } from '../battle/transition';
import { gait, onKerb, stepBattle, STRIDE } from '../battle/walk';
import { live, teleport, useGame } from '../store';
import { palette, PEOPLE_SCALE } from '../palette';
import { audio } from '../sound';
import type { View } from './views';
import { useStreetCharacter } from './street-character';

const SPEED = 5.5; // m/s
/** Radians a second, turning with the keys. */
const TURN = 2.3;
const RADIUS = 0.52; // half the shoulder width as drawn, so it can't clip into walls
/** What the kid gets up to when you leave them standing. */
const FIDGETS: Gesture[] = ['peek', 'airdrum', 'stretch', 'shoes', 'preen'];
/** How close a musician has to be to turn the player's head, in metres. */
const NOTICE = 14;
/** Metres from your eyes at which the camera no longer sees you, and from the base of the head up to them (as modelled). */
const CLOSE = 1.7;
const EYES_UP = 0.13;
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
  const ref = useRef<THREE.Group>(null!);
  const discoverTimer = useRef(0);
  const life = useMemo(() => Object.assign(createLife(built.rig, 'player'), { fidgets: FIDGETS }), [built]);
  /** Leaning into turns and into setting off. */
  const lean = useRef({ bank: 0, push: 0 });

  const body = useMemo(() => {
    const materials = new Set<THREE.Material>();
    built.root.traverse((o) => o instanceof THREE.Mesh && materials.add(o.material as THREE.Material));
    built.root.updateMatrixWorld(true);
    // The head turns about its base; the eyes are higher up.
    live.eye = (built.rig.Head.getWorldPosition(new THREE.Vector3()).y + EYES_UP) * PEOPLE_SCALE;
    return { materials, seen: true };
  }, [built]);

  useEffect(() => {
    // Dev hook for tools/screenshot.ts (visual-review skill).
    if (import.meta.env.DEV) {
      (window as any).__bb = {
        teleport,
        player: () => ({ ...live.player }),
        encounters: encounters.map((e) => ({ id: e.id, label: e.label, at: e.at })),
        spawn,
        // Put a battle's camera move at any point: `cut.skip = true` arrives at once.
        cut,
        step: stepBattle,
        /** Look at the street another way: `view('bird')`. */
        view: (view: View) => useGame.setState({ view }),
        live,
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

  useFrame(({ clock, camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = live.player;
    const { target, setTarget, battle, view } = useGame.getState();

    // Keyboard moves relative to the camera: "up" walks away from the camera.
    const yaw = live.cameraYaw;
    fwd.set(-Math.sin(yaw), -Math.cos(yaw));
    right.set(Math.cos(yaw), -Math.sin(yaw));
    dir.set(0, 0);
    // Face to face with someone, the walk is not yours to steer: see battle/walk.ts.
    if (!battle) {
      if (keys.has('w') || keys.has('arrowup')) dir.add(fwd);
      if (keys.has('s') || keys.has('arrowdown')) dir.sub(fwd);
      if (keys.has('d') || keys.has('arrowright')) dir.add(right);
      if (keys.has('a') || keys.has('arrowleft')) dir.sub(right);
    }
    // Down on the street, left and right turn you round.
    if (view !== 'city' && !battle) {
      dir.set(0, 0);
      const on = (...k: string[]) => Number(k.some((key) => keys.has(key)));
      const ahead = on('w', 'arrowup') - on('s', 'arrowdown');
      const turn = on('a', 'arrowleft') - on('d', 'arrowright');
      dir.addScaledVector(fwd, ahead);
      live.cameraYaw += turn * TURN * dt * (ahead < 0 ? -1 : 1);
      if (turn && !ahead) p.heading = turnTo(p.heading, live.cameraYaw + Math.PI, 1 - Math.exp(-dt * 10));
    }
    const run = keys.has('shift') ? 1.6 : 1;

    if (dir.lengthSq() === 0 && target && !battle) {
      dir.set(target[0] - p.x, target[1] - p.z);
      if (dir.length() < 0.3) {
        setTarget(null);
        dir.set(0, 0);
      }
    }

    let moving = false;
    let turned = 0;
    if (dir.lengthSq() > 0) {
      dir.normalize().multiplyScalar(SPEED * run * dt);
      const before = [p.x, p.z];
      [p.x, p.z] = resolveCircle(p.x + dir.x, p.z + dir.y, RADIUS, layout.colliders, layout.bounds);
      const travelled = Math.hypot(p.x - before[0]!, p.z - before[1]!);
      moving = travelled > 1e-4;
      const steps = Math.floor(gait.phase * 2);
      gait.phase += travelled / STRIDE;
      if (Math.floor(gait.phase * 2) !== steps) audio.footstep();
      if (moving) useGame.getState().reach('walked');
      const want = Math.atan2(dir.x, dir.y);
      let delta = want - p.heading;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      turned = delta * Math.min(1, dt * 12);
      p.heading += turned;
      // Stuck against a wall while tap-moving: give up instead of grinding.
      if (!moving && target) setTarget(null);
    }

    // Step up onto block islands.
    const onBlock = onKerb(layout, p.x, p.z);
    const g = ref.current;
    const was = gait.amount;
    if (!battle) {
      gait.amount += ((moving ? 1 : 0) - gait.amount) * Math.min(1, dt * 14);
      gait.run += ((moving && run > 1 ? 1 : 0) - gait.run) * Math.min(1, dt * 8);
    }
    applyPose(built.rig, 'idle', clock.elapsedTime);
    addStride(built.rig, gait.phase, gait.amount, gait.run);
    const l = lean.current;
    const settle = 1 - Math.exp(-dt * 9);
    l.bank += (THREE.MathUtils.clamp((turned / Math.max(dt, 1e-3)) * -0.05, -0.28, 0.28) - l.bank) * settle;
    l.push += (THREE.MathUtils.clamp(((gait.amount - was) / Math.max(dt, 1e-3)) * 0.06, -0.2, 0.3) - l.push) * settle;
    built.rig.Spine.rotation.z += l.bank;
    built.rig.Spine.rotation.x += l.push;

    // Too close to see yourself: in first person, or with your back to a wall. Your shadow stays.
    const from = camera.position;
    const seen = Math.hypot(from.x - p.x, from.y - g.position.y - live.eye, from.z - p.z) > CLOSE;
    if (seen !== body.seen) {
      body.seen = seen;
      for (const m of body.materials) m.colorWrite = m.depthWrite = seen;
    }

    // Ease up and down kerbs.
    g.position.set(p.x, THREE.MathUtils.lerp(g.position.y, onBlock ? CURB_HEIGHT : 0, 1 - Math.exp(-dt * 18)), p.z);
    g.rotation.y = p.heading;
    live.ground = g.position.y;

    // Nearest encounter in range drives the interact prompt.
    const near = encounters.find((e) => Math.hypot(e.at[0] - p.x, e.at[1] - p.z) <= e.radius);
    // Someone drumming close by is worth a look, unless they are right behind you.
    let look: { yaw: number; pitch: number } | null = null;
    let nearest = NOTICE;
    for (const e of encounters) {
      const away = Math.hypot(e.at[0] - p.x, e.at[1] - p.z);
      if (away >= nearest) continue;
      const side = turnTo(0, Math.atan2(e.at[0] - p.x, e.at[1] - p.z) - p.heading, 1);
      if (Math.abs(side) > 1.9) continue;
      nearest = away;
      look = { yaw: side, pitch: 0.05 };
    }
    life.mood = look ? 'happy' : gait.run > 0.5 ? 'thrilled' : 'rest';
    life.step(dt, { look, still: !moving && !battle });
    const nearId = near?.id ?? null;
    // Not during a battle: first person stands outside the ring, and walking back in is not a new meeting.
    if (!battle && useGame.getState().nearbyEncounter !== nearId) {
      const game = useGame.getState();
      game.setNearby(nearId);
      // Walking up to someone new brings you face to face. Beaten musicians wait to be asked for a rematch.
      if (near && !game.won.has(near.id) && !winsNeeded(encounters, near, game.won)) game.setBattle(near.id);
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
