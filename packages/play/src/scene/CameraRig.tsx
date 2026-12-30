import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnvironmentDef } from '@bb/schema';
import { takesYouOn, usePlay, type PlacedEncounter, type PlacedPlace } from '../play-world';
import { winsNeeded } from '@bb/battle';
import { live, occupied, useGame } from '../store';
import { aimCamera, cameraPose, crane, cut, ramp, reducedMotion, turnTo } from '../battle/transition';
import { gait } from '../battle/walk';
import { stageSpot } from '../battle/stage-layout';
import { cityUniforms, CUTAWAY_RADIUS } from './city-material';
import { createGestures } from './gestures';
import { pick } from './aim';
import { canPerform, PERFORM_REACH, performSpot } from '../busk';
import { crowd } from './crowd';
import { BIRD, birdPose, CITY_YAW, EYES, eyesPose, freeWay, STREET_HAZE, type Stand, type View, type Wall } from './views';

/** W5: fixed isometric-style follow camera. Narrow FOV, high pitch, pinch/scroll zoom. The two views on the street are in views.ts. */
const CAMERA = { yaw: CITY_YAW, minDist: 26, maxDist: 260, lean: 0.8 };
/** Portrait phones see less width at the same FOV; pull back so the street stays in view. */
const PORTRAIT_PULLBACK = 1.45;

/** Seconds from one view to the next. */
const CHANGE = 0.9;
/** Nothing is ever near the city view, so its depth can be all the finer. */
const NEAR = { city: 5, low: 0.3 };
const FAR = { city: 900, low: STREET_HAZE.far + 10 };
/** How the camera comes round behind you as you walk: how eagerly, how fast at most (radians a second), and how soon it gets going. */
const FOLLOW = { pull: 2.8, most: 2.4, start: 9 };
/** After you look around on the move, it leaves you to it for this long (ms). */
const LOOKING = 1200;
/** The city view looks this far ahead of a walker, as a share of its distance, and no further than so many metres. */
const LEAD = { share: 0.1, most: 6 };
/** A busk is seen from this close, with the two of you this share of the distance above the middle of the screen, upright and on its side. */
const BUSK = { distance: 28, over: [0.06, 0.02], /** And how far it looks from you two towards the crowd. */ crowd: 0.3 } as const;
/**
 * Street performing is seen as you see it (ADR-0023): from just behind the two of you, a little above your heads, looking out at the
 * people listening, wide enough to keep the musician beside you in the picture. Metres, and degrees of view; [wide screen, upright].
 */
const SET = { back: [3.4, 6.2], up: [3, 3.9], ahead: 6, look: 1.3, fov: [54, 68] } as const;
/** Going in at a door is seen from this close. */
const DOOR = 20;
/** Metres you can slide the city view away from yourself. */
const PAN = 90;

/** Radians per pixel dragged. */
const DRAG = 0.0055;
/** Down on the street, haze and shadows cover what is ahead of you, as if seen from here in the city view. */
const AHEAD = { metres: 20, distance: 74 };

/** Camera position relative to its focus for an environment's framing at a given distance. */
export function isoOffset(cam: EnvironmentDef['camera'], distance = cam.distance, portrait = false, out = new THREE.Vector3()) {
  const d = distance * (portrait ? PORTRAIT_PULLBACK : 1);
  const pitch = THREE.MathUtils.degToRad(cam.pitch);
  return out.set(d * Math.cos(pitch) * Math.sin(CAMERA.yaw), d * Math.sin(pitch), d * Math.cos(pitch) * Math.cos(CAMERA.yaw));
}

export function CameraRig() {
  const { camera, gl, size, raycaster } = useThree();
  const { encounters, places, layout, environment: { camera: framing } } = usePlay();
  const walls = useMemo(() => layout.blocks.flatMap((b) => b.lots.flatMap((l): Wall[] => (l.kind === 'building' ? [{ ...l.rect, height: l.height }] : []))), [layout]);
  /** The views on the street: how far up or down you look in each, and how far back the camera hangs, as asked and as there is room for. */
  const street = useRef({ bird: BIRD.pitch as number, eyes: EYES.pitch as number, back: BIRD.distance as number, room: BIRD.distance as number });
  /** On the way from one view to the next. */
  const change = useRef({ view: 'city' as View | 'set', k: 1, from: cameraPose(), to: cameraPose() });
  const dist = useRef(framing.distance);
  const zoom = useRef(framing.distance);
  const stage = useRef(0);
  const focus = useRef(new THREE.Vector3(live.player.x, 0, live.player.z));
  const tmp = useRef(new THREE.Vector3());
  const offset = useRef(new THREE.Vector3());
  const shot = useRef(cameraPose());
  /** Turning speed of the camera, radians a second; how far the city view has been slid away from you, and how far it looks ahead. */
  const spin = useRef(0);
  const pan = useRef(new THREE.Vector3());
  const lead = useRef(new THREE.Vector3());
  /** How far the camera has come down to a busk, 0 to 1. */
  const close = useRef(0);
  /** The same for a door. */
  const door = useRef(0);

  useEffect(() => void (dist.current = framing.distance), [framing.distance]);

  const gestures = useRef<ReturnType<typeof createGestures> | null>(null);
  /** The place in the world under a point of the screen, in pixels, and the musician or the door there. */
  const spot = useRef((_x: number, _y: number): { at: [number, number]; who?: PlacedEncounter | PlacedPlace } => ({ at: [0, 0] }));
  spot.current = (x, y) => {
    raycaster.setFromCamera(ndc2.set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2), camera);
    const above = useGame.getState().view === 'city' ? { cutaway: CUTAWAY_RADIUS } : undefined;
    return pick(raycaster.ray, { from: live.player, walls, people: [...encounters, ...places], above });
  };

  useEffect(() => {
    // Dev hook for tools/ui-check.ts: where somebody standing there is on the screen, in pixels.
    if (import.meta.env.DEV)
      (window as any).__bbScreen = ([x, z]: [number, number]) => {
        const at = new THREE.Vector3(x, 1.2, z).project(camera);
        return [((at.x + 1) / 2) * size.width, ((1 - at.y) / 2) * size.height];
      };
  }, [camera, size]);

  useEffect(() => {
    const el = gl.domElement;
    const clamp = (d: number) => THREE.MathUtils.clamp(d, CAMERA.minDist, CAMERA.maxDist);
    const zoomBy = (k: number) => {
      if (useGame.getState().view === 'city') dist.current = clamp(dist.current * k);
      else street.current.back = THREE.MathUtils.clamp(street.current.back * k, BIRD.near, BIRD.far);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(e.deltaY * 0.001));
    };
    const look = (dx: number, dy: number) => {
      const game = useGame.getState();
      const { view } = game;
      if (occupied(game)) return;
      live.turned = performance.now();
      if (view === 'city') {
        // Slide the city under your fingers.
        const metres = (2 * live.cameraDist * Math.tan(THREE.MathUtils.degToRad(framing.fov / 2))) / el.clientHeight;
        const [x, z] = [-dx * metres, (-dy * metres) / Math.sin(THREE.MathUtils.degToRad(framing.pitch))];
        const [sin, cos] = [Math.sin(CAMERA.yaw), Math.cos(CAMERA.yaw)];
        pan.current.x += x * cos + z * sin;
        pan.current.z += -x * sin + z * cos;
        pan.current.clampLength(0, PAN);
        return;
      }
      const { least, most } = view === 'bird' ? BIRD : EYES;
      live.cameraYaw += dx * DRAG;
      spin.current = 0;
      street.current[view] = THREE.MathUtils.clamp(street.current[view] - dy * DRAG * (view === 'bird' ? -1 : 1), least, most);
    };
    const g = createGestures({
      tap: (x, y) => {
        const game = useGame.getState();
        if (occupied(game)) return;
        const { at, who } = spot.current(x, y);
        // A performing spot (ADR-0022), nearer the tap than its musician is: go and stand on it, and you start playing.
        const away = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        const stage = who && 'keeper' in who ? undefined : encounters.find((e) => canPerform(encounters, e, game.won) && away(performSpot(e), at) < Math.min(PERFORM_REACH, away(e.at, at)));
        if (stage) {
          const to = performSpot(stage);
          if (away(to, [live.player.x, live.player.z]) < PERFORM_REACH) return game.setBusking(stage.id);
          live.turned = -Infinity;
          game.setTarget(to);
          useGame.setState({ toPerform: stage.id });
          return;
        }
        if (who && 'keeper' in who) {
          live.turned = -Infinity;
          return who.id === game.nearbyPlace ? game.visit(who.id) : game.setTarget(at, who.id);
        }
        // Next to them already: a tap on them is all it takes.
        if (who && who.id === game.nearbyEncounter) {
          game.setTarget(null);
          if (takesYouOn(encounters, who, game.won)) game.setBattle(who.id);
          return;
        }
        // Off you go, and the camera with you.
        live.turned = -Infinity;
        game.setTarget(at, who?.id);
      },
      look,
      pinch: (k) => zoomBy(1 / k),
    });
    gestures.current = g;
    const press = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, button: e.button };
    };
    // By the event's own clock: on a slow frame it arrives late, and a quick tap would pass for a long press.
    const onDown = (e: PointerEvent) => g.down(press(e), e.timeStamp);
    const onMove = (e: PointerEvent) => g.move(press(e));
    const onUp = (e: PointerEvent) => g.up(press(e), e.timeStamp);
    const onCancel = () => g.cancel();
    const onMenu = (e: Event) => e.preventDefault();
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('contextmenu', onMenu);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
    return () => {
      live.steer = null;
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('contextmenu', onMenu);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
    };
  }, [gl, framing, encounters, places]);

  useFrame((_, dt) => {
    const p = live.player;
    const held = occupied(useGame.getState()) ? null : gestures.current?.steering(performance.now());
    if (held) {
      if (!live.steer) {
        useGame.getState().setTarget(null);
        live.turned = -Infinity;
      }
      live.steer = spot.current(held.x, held.y).at;
    } else live.steer = null;
    // Lean in when a musician is in reach: closer, and framed between the two of you.
    const near = encounters.find((e) => e.id === useGame.getState().nearbyEncounter);
    stage.current += ((near ? 1 : 0) - stage.current) * (1 - Math.exp(-dt * 2.6));
    tmp.current.set(p.x, 0, p.z);
    if (near) tmp.current.lerp(stagePoint.set(near.at[0], 0, near.at[1]), 0.55);
    const busking = !!useGame.getState().busking;
    if (busking && near) {
      const people = crowd.fans.filter((f) => f.here && encounters[f.corner] === near);
      for (const f of people) {
        tmp.current.x += ((f.home[0] - near.at[0]) * BUSK.crowd) / people.length;
        tmp.current.z += ((f.home[1] - near.at[1]) * BUSK.crowd) / people.length;
      }
    }
    close.current += ((busking ? 1 : 0) - close.current) * (1 - Math.exp(-dt * 2.6));
    // See more of where you are going than of where you were.
    const ahead = live.walking && !near ? Math.min(LEAD.most, dist.current * LEAD.share) : 0;
    lead.current.lerp(leadTo.set(Math.sin(p.heading) * ahead, 0, Math.cos(p.heading) * ahead), 1 - Math.exp(-dt * 1.8));
    tmp.current.add(lead.current);
    // Set off, and the camera comes back from wherever you slid it.
    if ((live.walking && performance.now() - live.turned > LOOKING) || occupied(useGame.getState()) || useGame.getState().view !== 'city') pan.current.multiplyScalar(Math.exp(-dt * 3));
    focus.current.lerp(tmp.current, 1 - Math.exp(-dt * (near ? 3 : 6)));
    zoom.current += (dist.current - zoom.current) * (1 - Math.exp(-dt * 10));
    // Players who zoomed in already keep their own framing.
    const usual = zoom.current * THREE.MathUtils.lerp(1, CAMERA.lean, stage.current * THREE.MathUtils.smoothstep(zoom.current, 30, 44));
    const d = THREE.MathUtils.lerp(THREE.MathUtils.lerp(usual, Math.min(usual, BUSK.distance), close.current), Math.min(usual, DOOR), door.current);
    const entering = !!useGame.getState().visiting;
    door.current = useGame.getState().visiting?.stage === 'inside' ? 1 : door.current + ((entering ? 1 : 0) - door.current) * (1 - Math.exp(-dt * 3.2));
    live.cameraDist = d * (size.width < size.height ? PORTRAIT_PULLBACK : 1);
    isoOffset(framing, d, size.width < size.height, offset.current);
    const tall = size.width < size.height;
    const c = change.current;
    const game = useGame.getState();
    // Street performing, you look out at the crowd with your partner beside you.
    const partner = game.busking && encounters.find((e) => e.id === game.busking!.id);
    const chosen = partner ? 'set' : game.view;
    if (chosen !== c.view) {
      // Go from wherever the camera is now, even halfway through the last change.
      Object.assign(c.from, { fov: cut.street.fov });
      c.from.position.copy(cut.street.position);
      c.from.target.copy(cut.street.target);
      if (c.view === 'city') live.cameraYaw = p.heading + Math.PI;
      Object.assign(c, { view: chosen, k: 0 });
    }
    c.k = reducedMotion() ? 1 : Math.min(1, c.k + dt / CHANGE);
    if (chosen === 'city') {
      live.cameraYaw = CAMERA.yaw;
      // The two of you stay clear of the pads: over them upright, between them on its side.
      const low = close.current * d * (tall ? BUSK.over[0] : BUSK.over[1]);
      const [x, z] = [focus.current.x + pan.current.x + Math.sin(CAMERA.yaw) * low, focus.current.z + pan.current.z + Math.cos(CAMERA.yaw) * low];
      c.to.target.set(x, 1, z);
      c.to.position.set(x + offset.current.x, offset.current.y, z + offset.current.z);
      c.to.fov = framing.fov;
    } else {
      // Unseen behind a battle: be looking at the musician again by the time it is over.
      const them = game.battle && cut.zoom === 1 && encounters.find((e) => e.id === game.battle);
      if (them) live.cameraYaw = Math.atan2(p.x - them.at[0], p.z - them.at[1]);
      // No faster than you walk when frames are slow (Player caps its steps alike).
      const step = Math.min(dt, 0.05);
      // Walking: the view comes round behind you, unless you are looking about yourself.
      const away = live.walking && !game.battle && performance.now() - live.turned > LOOKING ? turnTo(0, p.heading + Math.PI - live.cameraYaw, 1) : 0;
      spin.current += (THREE.MathUtils.clamp(away * FOLLOW.pull, -FOLLOW.most, FOLLOW.most) - spin.current) * (1 - Math.exp(-step * FOLLOW.start));
      if (!them) live.cameraYaw += spin.current * step;
      stand.x = p.x;
      stand.z = p.z;
      stand.eye = live.eye;
      stand.ground = live.ground;
      const s = street.current;
      if (partner) {
        const { x, z, yaw } = stageSpot(partner);
        const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
        const i = tall ? 1 : 0;
        c.to.position.set(x + fx * SET.back[i], stand.ground + SET.up[i], z + fz * SET.back[i]);
        c.to.target.set(x - fx * SET.ahead, stand.ground + SET.look, z - fz * SET.ahead);
        c.to.fov = SET.fov[i];
        // Looking the way you face, so the street view you come back to starts there.
        live.cameraYaw = yaw;
      } else if (chosen === 'eyes') {
        if (!reducedMotion()) stand.ground += Math.abs(Math.sin(gait.phase * Math.PI * 2)) * 0.07 * gait.amount;
        eyesPose(stand, live.cameraYaw, s.eyes, tall, c.to);
      } else {
        birdPose(stand, live.cameraYaw, s.bird, s.back, tall, c.to);
        // In at once when a wall is in the way, out again gently.
        const room = s.back * freeWay(c.to.target, c.to.position, walls);
        s.room = room < s.room ? THREE.MathUtils.lerp(s.room, room, 1 - Math.exp(-dt * 20)) : s.room + (room - s.room) * (1 - Math.exp(-dt * 3));
        birdPose(stand, live.cameraYaw, s.bird, Math.max(0.4, s.room), tall, c.to);
      }
    }
    const { street: home } = cut;
    if (c.k < 1) crane(c.from, c.to, c.k, home);
    else {
      home.position.copy(c.to.position);
      home.target.copy(c.to.target);
      home.fov = c.to.fov;
    }
    const low = chosen !== 'city' || c.k < 1;
    if (low !== game.low) useGame.setState({ low });
    const cam = camera as THREE.PerspectiveCamera;
    const nearest = low ? NEAR.low : NEAR.city;
    if (cam.near !== nearest) {
      cam.near = nearest;
      cam.far = low ? FAR.low : FAR.city;
      cam.updateProjectionMatrix();
    }
    // On the way into a battle both canvases follow the same path, so the stage can take over mid-move.
    const flying = cut.zoom > 0 && !reducedMotion();
    const view = flying ? crane(home, cut.stage, cut.zoom, shot.current) : home;
    aimCamera(camera, view);
    if (flying) live.cameraDist = view.position.distanceTo(view.target);
    live.focus.x = view.target.x;
    live.focus.z = view.target.z;
    if (chosen !== 'city' && !flying) {
      live.cameraDist = AHEAD.distance;
      live.focus.x = p.x - Math.sin(live.cameraYaw) * AHEAD.metres;
      live.focus.z = p.z - Math.cos(live.cameraYaw) * AHEAD.metres;
    }

    // The cutaway opens the way for the camera as it comes down, then closes: the stage has its own clear view.
    cityUniforms.uBBCamera.value.copy(camera.position);
    cityUniforms.uBBPlayer.value.set(p.x, 1, p.z).lerp(cut.stage.target, flying ? ramp(cut.zoom) : 0);
    // Behind you, only a tree or a lamp can come between. Your own eyes see everything.
    const cutaway = chosen === 'city' ? CUTAWAY_RADIUS : chosen === 'bird' || chosen === 'set' ? 1.3 : 0;
    cityUniforms.uBBRadius.value = cutaway * (flying ? 1 - ramp(cut.zoom, 0.7, 1) : 1);

    updateEdgeArrow(camera, size, encounters, chosen === 'city' ? null : walls);
  });
  return null;
}

const stand: Stand = { x: 0, z: 0, ground: 0, eye: 2 };
const stagePoint = new THREE.Vector3();
const leadTo = new THREE.Vector3();
const ndc2 = new THREE.Vector2();
const ndc = new THREE.Vector3();
const look = new THREE.Vector3();
const heading = new THREE.Vector3();
/** U4: from the screen edge, point at the nearest musician who can be battled and hasn't been beaten, new faces first. */
function updateEdgeArrow(camera: THREE.Camera, size: { width: number; height: number }, encounters: PlacedEncounter[], /** Down on the street. */ walls: readonly Wall[] | null) {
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
  ndc.set(e.at[0], 1.5, e.at[1]);
  if (walls) {
    // To your left or right, or a marker over them while a building hides them.
    const hidden = best > 45 || freeWay(camera.position, ndc, walls) < 1;
    const ahead = camera.getWorldDirection(look).dot(heading.subVectors(ndc, camera.position)) > 0;
    const side = Math.sign(heading.x * -look.z + heading.z * look.x) || 1;
    ndc.y = 4;
    ndc.project(camera);
    const beyond = !ahead || Math.abs(ndc.x) > 0.88;
    if (!beyond && !hidden) return void (el.style.display = 'none');
    const x = beyond ? side * 0.88 : ndc.x;
    const y = beyond ? 0.1 : THREE.MathUtils.clamp(ndc.y, -0.1, 0.5);
    return place(el, ((x + 1) / 2) * size.width, ((1 - y) / 2) * size.height, beyond ? (side > 0 ? 0 : Math.PI) : Math.PI / 2);
  }
  ndc.project(camera);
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
  place(el, x, y, Math.atan2(-ay, ax));
}

/** The arrow at a point of the screen, but never on the controls or under a camera: its parent is the room it has. */
function place(el: HTMLElement, x: number, y: number, turn: number) {
  const room = el.parentElement!;
  const within = (v: number, from: number, length: number) => THREE.MathUtils.clamp(v - from, 16, Math.max(16, length - 16));
  el.style.display = 'block';
  el.style.transform = `translate(${within(x, room.offsetLeft, room.offsetWidth)}px, ${within(y, room.offsetTop, room.offsetHeight)}px) translate(-50%, -50%) rotate(${turn}rad)`;
}
