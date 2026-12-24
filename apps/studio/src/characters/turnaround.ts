/** Runs in a bare page for tools/turnaround.ts: one character, four views, drawn the way the turnaround sheets are. */
import * as THREE from 'three';
import { applyPose, buildCharacter, buildStick, createLife, playSticks, restArms, stickMaterial, type Gesture, type Mood, type Pose, type Rig } from '@bb/characters';
import type { CharacterDef, EnvironmentDef, StickLook } from '@bb/schema';
import { LIGHTING } from '@bb/engine';
import { hitsBetween, strokeAt, streetGroove } from '@bb/audio';

export interface Shot {
  def: CharacterDef;
  env: EnvironmentDef;
  /** Sheet size in pixels. */
  width: number;
  height: number;
  /** Per view: turn (radians), where the feet stand (x, y px) and how tall the figure is drawn (px). */
  views: { turn: number; x: number; foot: number; tall: number }[];
  /** Flat black on nothing, for measuring. */
  silhouette?: boolean;
  /** Strike a pose instead of the sheet's stance: [pose, seconds in, gesture, mood, sticks at rest], one per view. */
  poses?: [Pose, number, Gesture?, Mood?, boolean?][];
}

/** The sheets' stance: arms hanging a little away from the body, elbows soft. */
function stand(rig: Rig, def: CharacterDef) {
  applyPose(rig, 'apose', 0);
  rig.Spine2.rotation.x = 0;
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    rig[`${side}Arm`].rotation.set(0.05, 0, sx * 0.2);
    rig[`${side}ForeArm`].rotation.set(-0.12, 0, sx * -0.12);
    rig[`${side}Hand`].rotation.set(0, 0, sx * -0.04);
    rig[`${side}UpLeg`].rotation.z = 0;
    // Arms measured from the sheet hang here as they do in the game.
    if ((def.measured?.armsOut ?? 0) > 0.05) for (const part of ['Arm', 'ForeArm', 'Hand'] as const) rig[`${side}${part}`].quaternion.copy(rig[`${side}${part}`].userData.arms.loose);
  }
}

/** One figure ready to draw, and how tall it stands. */
function figure(s: Shot, at?: NonNullable<Shot['poses']>[number]) {
  const [pose, time, gesture, mood, resting] = at ?? ['apose', 0];
  const built = buildCharacter(s.def, 'hero', pose);
  const { root, rig } = built;
  if (!at) stand(rig, s.def);
  else {
    const life = createLife(rig, 3);
    if (mood) life.mood = mood;
    if (gesture) life.play(gesture);
    for (let t = 0; t <= time; t += 1 / 30) {
      applyPose(rig, pose, t);
      if (resting) restArms(rig, 1);
      life.step(1 / 30, { still: false });
    }
  }
  root.updateMatrixWorld(true);
  // Measure the figure without a drum on the ground beside it.
  const body = new THREE.Box3();
  root.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) {
      o.computeBoundingBox();
      body.union(o.boundingBox!.clone().applyMatrix4(o.matrixWorld));
    } else if (o instanceof THREE.Mesh) o.visible = pose === 'drum';
  });
  return { ...built, tall: at ? s.def.body.height : body.max.y };
}

function draw(s: Shot) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(s.width, s.height);
  renderer.toneMapping = s.silhouette ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  document.body.replaceChildren(renderer.domElement);
  const figures = s.views.map((_, i) => (i === 0 || s.poses ? figure(s, s.poses?.[i]) : null));
  const { triangles, drawCalls, tall } = figures[0]!;

  const scene = new THREE.Scene();
  const { light } = s.env;
  scene.add(new THREE.HemisphereLight(light.skyColor, light.groundColor, light.fillIntensity));
  const sun = new THREE.DirectionalLight(light.sunColor, light.sunIntensity);
  sun.position.set(-2.4, 3.6, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.6 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const { portraitFill } = LIGHTING;
  const fill = new THREE.DirectionalLight(portraitFill.color, portraitFill.intensity);
  fill.position.set(...(portraitFill.position as [number, number, number]));
  scene.add(fill);
  const rim = new THREE.DirectionalLight('#bcd0ff', 0.6);
  rim.position.set(3, 2, -3);
  scene.add(rim);
  const turn = new THREE.Group();
  scene.add(turn);
  if (s.silhouette) scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#000000' });
  renderer.setClearColor('#000000', 0);
  renderer.clear();
  s.views.forEach((v, i) => {
    if (figures[i]) turn.clear().add(figures[i].root);
    // Long lens at chest height, like the sheets. Metres to pixels: `tall` metres fill v.tall pixels.
    const dist = tall * 7;
    const metres = (s.height / v.tall) * tall;
    const cam = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(metres / 2 / dist)), s.width / s.height, 0.1, 50);
    const midY = metres / 2 - ((s.height - v.foot) / s.height) * metres;
    cam.position.set(0, midY, dist);
    cam.setViewOffset(s.width, s.height, s.width / 2 - v.x, 0, s.width, s.height);
    turn.rotation.y = v.turn;
    scene.updateMatrixWorld(true);
    renderer.clearDepth();
    renderer.render(scene, cam);
  });
  return { triangles, drawCalls, tall };
}

interface Sheet extends Shot {
  /** The turnaround image, as a data URI. */
  ref: string;
  /** Per view: a strip of the sheet that holds one figure and clean background at both edges. */
  crops: [number, number][];
}

/** Which pixels are the figure: anything unlike the backdrop, read at both edges of the strip on every row. */
function refMask(px: Uint8ClampedArray, W: number, [x0, x1]: [number, number], y0: number, y1: number) {
  const w = x1 - x0;
  const out = new Uint8Array(w * (y1 - y0));
  for (let y = y0; y < y1; y++) {
    const at = (x: number) => [0, 1, 2].map((c) => px[(y * W + x) * 4 + c]!);
    const [a, b] = [at(x0 + 2), at(x1 - 3)];
    for (let i = 0; i < w; i++) {
      const p = at(x0 + i);
      const d = Math.hypot(...p.map((v, c) => v - (a[c]! + ((b[c]! - a[c]!) * i) / w)));
      out[(y - y0) * w + i] = d > 30 ? 1 : 0;
    }
  }
  return out;
}

/** Turnaround above, model below, an overlay of both outlines, and how far apart they are. */
async function sheet(s: Sheet) {
  const img = new Image();
  img.src = s.ref;
  await img.decode();
  const [W, H] = [s.width, s.height];
  const layer = () => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [W, H];
    return c.getContext('2d', { willReadFrequently: true })!;
  };
  const ref = layer();
  ref.drawImage(img, 0, 0, W, H);
  const info = draw(s);
  const model = layer();
  // The sheet's own backdrop, stretched from its left edge.
  model.drawImage(img, 0, 0, 40, H, 0, 0, W, H);
  model.drawImage(document.querySelector('canvas')!, 0, 0);
  draw({ ...s, silhouette: true });
  const flat = layer();
  flat.drawImage(document.querySelector('canvas')!, 0, 0);

  const over = layer();
  over.fillStyle = '#f4f2ed';
  over.fillRect(0, 0, W, H);
  const image = over.getImageData(0, 0, W, H);
  const rp = ref.getImageData(0, 0, W, H).data;
  const mp = flat.getImageData(0, 0, W, H).data;
  const views = s.crops.map((crop, k) => {
    const v = s.views[k]!;
    const top = v.foot - v.tall - 6;
    const mask = refMask(rp, W, crop, top, v.foot);
    const w = crop[1] - crop[0];
    let both = 0;
    let any = 0;
    /** Width of the outline at 24 heights, in % of standing height. */
    const widths: [height: number, ref: number, model: number][] = [];
    for (let y = top; y < v.foot; y++) {
      const span = [[w, 0], [w, 0]];
      for (let i = 0; i < w; i++) {
        const r = mask[(y - top) * w + i]!;
        const o = (y * W + crop[0] + i) * 4;
        const m = mp[o + 3]! > 127 ? 1 : 0;
        both += r & m;
        any += r | m;
        const c = r && m ? [70, 70, 74] : r ? [226, 60, 60] : m ? [40, 120, 230] : null;
        if (c) for (let j = 0; j < 3; j++) image.data[o + j] = c[j]!;
        [r, m].forEach((hit, j) => hit && (span[j]![0] = Math.min(span[j]![0]!, i), span[j]![1] = Math.max(span[j]![1]!, i)));
      }
      const up = (v.foot - y) / v.tall;
      if (Math.abs(up * 24 - Math.round(up * 24)) < 12 / v.tall) {
        const [a, b] = span.map(([lo, hi]) => +((Math.max(0, hi! - lo!) / v.tall) * 100).toFixed(1));
        widths.push([+(up * 100).toFixed(1), a!, b!]);
      }
    }
    return { match: +(both / any).toFixed(3), widths };
  });
  over.putImageData(image, 0, 0);

  const all = document.createElement('canvas');
  [all.width, all.height] = [W, H * 3];
  const g = all.getContext('2d')!;
  [ref, model, over].forEach((c, i) => g.drawImage(c.canvas, 0, H * i));
  document.body.replaceChildren(all);
  return { ...info, views, png: all.toDataURL('image/png') };
}

/** The model alone, one figure per pose. */
function lineup(s: Shot) {
  draw(s);
  const c = document.createElement('canvas');
  [c.width, c.height] = [s.width, s.height];
  const g = c.getContext('2d')!;
  g.fillStyle = '#8f9496';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(document.querySelector('canvas')!, 0, 0);
  return c.toDataURL('image/png');
}

export interface Reel {
  defs: CharacterDef[];
  env: EnvironmentDef;
  pattern: Parameters<typeof streetGroove>[0];
  width: number;
  height: number;
  /** Which way they face, in radians. */
  turn: number;
  columns: number;
}

/** Everyone playing the same pattern side by side. Returns a function that draws one moment as a JPEG. */
function reel(r: Reel) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(r.width, r.height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setScissorTest(true);
  document.body.replaceChildren(renderer.domElement);
  const groove = streetGroove(r.pattern);
  const { light } = r.env;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8f9496');
  scene.add(new THREE.HemisphereLight(light.skyColor, light.groundColor, light.fillIntensity));
  const sun = new THREE.DirectionalLight(light.sunColor, light.sunIntensity);
  sun.position.set(-2.4, 3.6, 3.4);
  const fill = new THREE.DirectionalLight(LIGHTING.portraitFill.color, LIGHTING.portraitFill.intensity);
  fill.position.set(0, 1.5, 4);
  scene.add(sun, fill);
  const cast = r.defs.map((def) => {
    const { root, rig } = buildCharacter(def, 'hero', 'drum');
    root.rotation.y = r.turn;
    root.visible = false;
    scene.add(root);
    return { root, rig, life: createLife(rig, def.id) };
  });
  const rows = Math.ceil(cast.length / r.columns);
  const [w, h] = [r.width / r.columns, r.height / rows];
  const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 50);
  cam.position.set(0, 1.5, 7);
  cam.lookAt(0, 1.02, 0);
  let last = 0;
  renderer.setClearColor('#8f9496');
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);
  const frame = (t: number) => {
    cast.forEach(({ root, rig, life }, i) => {
      applyPose(rig, 'drum', 0);
      playSticks(rig, strokeAt(groove, 'L', t), strokeAt(groove, 'R', t));
      life.mood = 'groove';
      life.step(Math.max(0, t - last), { look: { yaw: 0, pitch: -0.1 }, music: { beats: (t * r.pattern.bpm) / 60, amount: 1 } });
      const x = (i % r.columns) * w;
      const y = r.height - (Math.floor(i / r.columns) + 1) * h;
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      root.visible = true;
      renderer.render(scene, cam);
      root.visible = false;
    });
    last = t;
    return renderer.domElement.toDataURL('image/jpeg', 0.9);
  };
  const hits = (from: number, to: number) => hitsBetween(groove, from, to).map(({ time, hit }) => ({ time, loudness: hit.loudness, pad: hit.pad }));
  Object.assign(window, { frame, hits });
}

/** Pairs of sticks in columns: close up from both sides, then as a character holds them in a battle and on the street. */
function sticks({ looks, width, height }: { looks: StickLook[]; width: number; height: number }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.NeutralToneMapping;
  document.body.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8f9496');
  const sun = new THREE.DirectionalLight('#fff3e0', 2.6);
  sun.position.set(3, 5, 8);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b39a86', 2), sun);
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  const step = 5;
  looks.forEach((look, i) => {
    (['hand', 'hand', 'battle', 'street'] as const).forEach((detail, j) => {
      const m = new THREE.Mesh(buildStick(look, detail), detail === 'hand' ? stickMaterial() : plain);
      m.position.set(i * step + [0, 1.25, 2.4, 3.4][j]!, 0, 0);
      m.rotation.set(0.15, j === 1 ? 2.2 : 0.4, 0);
      scene.add(m);
    });
  });
  const w = looks.length * step;
  const h = (w * height) / width;
  const cam = new THREE.OrthographicCamera(-0.8, w - 0.8, 5 + h / 2, 5 - h / 2, 0.1, 100);
  cam.position.z = 40;
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
}
Object.assign(window, { sheet, lineup, reel, sticks });
