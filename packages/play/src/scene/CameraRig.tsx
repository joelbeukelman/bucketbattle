import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnvironmentDef } from '@bb/schema';
import { usePlay, type PlacedEncounter } from '../play-world';
import { winsNeeded } from '@bb/battle';
import { live, useGame } from '../store';
import { aimCamera, cameraPose, crane, cut, ramp, reducedMotion } from '../battle/transition';
import { cityUniforms, CUTAWAY_RADIUS } from './city-material';

/** W5: fixed isometric-style follow camera. Narrow FOV, high pitch, pinch/scroll zoom. */
const CAMERA = { yaw: Math.PI / 4, minDist: 26, maxDist: 260, lean: 0.8 };
/** Portrait phones see less width at the same FOV; pull back so the street stays in view. */
const PORTRAIT_PULLBACK = 1.45;

/** Camera position relative to its focus for an environment's framing at a given distance. */
export function isoOffset(cam: EnvironmentDef['camera'], distance = cam.distance, portrait = false, out = new THREE.Vector3()) {
  const d = distance * (portrait ? PORTRAIT_PULLBACK : 1);
  const pitch = THREE.MathUtils.degToRad(cam.pitch);
  return out.set(d * Math.cos(pitch) * Math.sin(CAMERA.yaw), d * Math.sin(pitch), d * Math.cos(pitch) * Math.cos(CAMERA.yaw));
}

export function CameraRig() {
  const { camera, gl, size } = useThree();
  const { encounters, environment: { camera: framing } } = usePlay();
  const dist = useRef(framing.distance);
  const zoom = useRef(framing.distance);
  const stage = useRef(0);
  const focus = useRef(new THREE.Vector3(live.player.x, 0, live.player.z));
  const tmp = useRef(new THREE.Vector3());
  const offset = useRef(new THREE.Vector3());
  const shot = useRef(cameraPose());

  useEffect(() => void (dist.current = framing.distance), [framing.distance]);

  useEffect(() => {
    const el = gl.domElement;
    const clamp = (d: number) => THREE.MathUtils.clamp(d, CAMERA.minDist, CAMERA.maxDist);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      dist.current = clamp(dist.current * Math.exp(e.deltaY * 0.001));
    };
    let pinch = 0;
    const span = (t: TouchList) => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY);
    const onTouchStart = (e: TouchEvent) => e.touches.length === 2 && (pinch = span(e.touches));
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch) return;
      const s = span(e.touches);
      dist.current = clamp(dist.current * (pinch / s));
      pinch = s;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart);
    el.addEventListener('touchmove', onTouchMove);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const p = live.player;
    // Lean in when a musician is in reach: closer, and framed between the two of you.
    const near = encounters.find((e) => e.id === useGame.getState().nearbyEncounter);
    stage.current += ((near ? 1 : 0) - stage.current) * (1 - Math.exp(-dt * 2.6));
    tmp.current.set(p.x, 0, p.z);
    if (near) tmp.current.lerp(stagePoint.set(near.at[0], 0, near.at[1]), 0.55);
    focus.current.lerp(tmp.current, 1 - Math.exp(-dt * (near ? 3 : 6)));
    zoom.current += (dist.current - zoom.current) * (1 - Math.exp(-dt * 10));
    // Players who zoomed in already keep their own framing.
    const d = zoom.current * THREE.MathUtils.lerp(1, CAMERA.lean, stage.current * THREE.MathUtils.smoothstep(zoom.current, 30, 44));
    live.cameraDist = d * (size.width < size.height ? PORTRAIT_PULLBACK : 1);
    isoOffset(framing, d, size.width < size.height, offset.current);
    const { street } = cut;
    street.target.set(focus.current.x, 1, focus.current.z);
    street.position.set(focus.current.x + offset.current.x, offset.current.y, focus.current.z + offset.current.z);
    street.fov = framing.fov;
    // On the way into a battle both canvases follow the same path, so the stage can take over mid-move.
    const flying = cut.zoom > 0 && !reducedMotion();
    const view = flying ? crane(street, cut.stage, cut.zoom, shot.current) : street;
    aimCamera(camera, view);
    if (flying) live.cameraDist = view.position.distanceTo(view.target);
    live.focus.x = view.target.x;
    live.focus.z = view.target.z;
    live.cameraYaw = CAMERA.yaw;

    // The cutaway opens the way for the camera as it comes down, then closes: the stage has its own clear view.
    cityUniforms.uBBCamera.value.copy(camera.position);
    cityUniforms.uBBPlayer.value.set(p.x, 1, p.z).lerp(cut.stage.target, flying ? ramp(cut.zoom) : 0);
    cityUniforms.uBBRadius.value = CUTAWAY_RADIUS * (flying ? 1 - ramp(cut.zoom, 0.7, 1) : 1);

    updateEdgeArrow(camera, size, encounters);
  });
  return null;
}

const stagePoint = new THREE.Vector3();
const ndc = new THREE.Vector3();
/** U4: from the screen edge, point at the nearest musician who can be battled and hasn't been beaten, new faces first. */
function updateEdgeArrow(camera: THREE.Camera, size: { width: number; height: number }, encounters: PlacedEncounter[]) {
  const el = live.arrow;
  if (!el) return;
  const { met, won } = useGame.getState();
  let e: PlacedEncounter | undefined;
  let best = Infinity;
  for (const c of encounters) {
    if (won.has(c.id) || winsNeeded(encounters, c, won)) continue;
    const d = Math.hypot(c.at[0] - live.player.x, c.at[1] - live.player.z) + (met.has(c.id) ? 1e6 : 0);
    if (d < best) [e, best] = [c, d];
  }
  if (!e) return void (el.style.display = 'none');
  ndc.set(e.at[0], 1.5, e.at[1]).project(camera);
  const onScreen = Math.abs(ndc.x) < 0.9 && Math.abs(ndc.y) < 0.85 && ndc.z < 1;
  if (onScreen) return void (el.style.display = 'none');
  const behind = ndc.z > 1;
  let ax = behind ? -ndc.x : ndc.x;
  let ay = behind ? -ndc.y : ndc.y;
  const k = 0.88 / Math.max(Math.abs(ax), Math.abs(ay));
  ax *= k;
  ay *= k;
  const x = ((ax + 1) / 2) * size.width;
  const y = ((1 - ay) / 2) * size.height;
  el.style.display = 'block';
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${Math.atan2(-ay, ax)}rad)`;
}
