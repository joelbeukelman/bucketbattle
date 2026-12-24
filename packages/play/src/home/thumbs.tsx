import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { CharacterDef, StickLook } from '@bb/schema';
import { applyPose, buildCharacter, buildStick, STICK_LENGTH, stickMaterial } from '@bb/characters';
import { crop, type Area } from './crop';

/** Something to draw, and the part of it to look at. */
interface Model {
  root: THREE.Object3D;
  frame: { y: number; height: number; width: number };
  dispose: () => void;
}
/** Made only when its turn comes. */
type Make = () => Model;
/** Pictures of the player's own character trying things on, and of their sticks, drawn one per frame so the stage never stutters. */
class Studio {
  private gl: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
  private jobs = new Map<HTMLCanvasElement, Make>();
  private raf = 0;

  constructor() {
    const sun = new THREE.DirectionalLight('#fff3e0', 2.6);
    sun.position.set(1.5, 2.5, 4);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b39a86', 2), sun);
  }

  draw = (canvas: HTMLCanvasElement, make: Make) => {
    // The newest wish for a picture wins.
    this.jobs.set(canvas, make);
    if (!this.raf) this.raf = requestAnimationFrame(this.next);
  };
  drop = (canvas: HTMLCanvasElement) => void this.jobs.delete(canvas);

  private next = () => {
    this.raf = 0;
    const job = this.jobs.entries().next().value;
    if (!job) return;
    const [canvas, make] = job;
    this.jobs.delete(canvas);
    if (!this.gl) {
      this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.gl.toneMapping = THREE.NeutralToneMapping;
    }
    const { width, height } = canvas;
    this.gl.setSize(width, height, false);
    const { root, frame: c, dispose } = make();
    this.scene.add(root);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const far = Math.max(c.height / 2 / half, c.width / 2 / half / (width / height)) * 1.06 + 0.3;
    this.camera.aspect = width / height;
    this.camera.position.set(0, c.y + far * 0.05, far);
    this.camera.lookAt(0, c.y, 0);
    this.camera.updateProjectionMatrix();
    this.gl.render(this.scene, this.camera);
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(this.gl.domElement, 0, 0);
    this.scene.remove(root);
    dispose();
    if (this.jobs.size) this.raf = requestAnimationFrame(this.next);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.jobs.clear();
    // Browsers allow only a few 3D canvases at once, so this one is given back.
    this.gl?.dispose();
    this.gl?.forceContextLoss();
    this.gl = null;
  }
}

const Ctx = createContext<Studio | null>(null);
export function ThumbStudio({ children }: { children: ReactNode }) {
  const studio = useRef<Studio>();
  studio.current ??= new Studio();
  useEffect(() => () => studio.current!.dispose(), []);
  return <Ctx.Provider value={studio.current}>{children}</Ctx.Provider>;
}

const person = (def: CharacterDef, area: Area) => (): Model => {
  const { root, rig, dispose } = buildCharacter(def, 'hero', 'idle');
  applyPose(rig, 'idle', 0);
  root.rotation.y = area === 'feet' || area === 'legs' ? 0.5 : 0.3;
  return { root, frame: crop(def, area), dispose };
};
/** Crossed, tips down. */
const pair = (look: StickLook) => (): Model => {
  const [geometry, material, root] = [buildStick(look, 'hand'), stickMaterial(), new THREE.Group()];
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(geometry, material);
    m.scale.setScalar(1 / STICK_LENGTH);
    m.quaternion.setFromEuler(new THREE.Euler(0, side * 0.5, side * 0.5, 'ZYX'));
    m.position.set(side * 0.24, 0.06, side * 0.05);
    root.add(m);
  }
  return {
    root,
    frame: { y: 0.5, height: 1, width: 0.8 },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
};

function Picture({ make, of, wide = 1 }: { make: Make; /** Drawn again when this changes. */ of: string; wide?: number }) {
  const studio = useContext(Ctx)!;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    // Wait for the colour or slider to settle.
    const t = setTimeout(() => studio.draw(canvas, make), 60);
    return () => {
      clearTimeout(t);
      studio.drop(canvas);
    };
  }, [of]);
  return <canvas ref={ref} width={Math.round(176 * wide)} height={176} style={{ aspectRatio: wide }} aria-hidden="true" />;
}
export const Thumb = ({ def, area, wide }: { def: CharacterDef; area: Area; /** Width against height. */ wide?: number }) => <Picture make={person(def, area)} of={area + JSON.stringify(def)} wide={wide} />;
export const StickThumb = ({ look }: { look: StickLook }) => <Picture make={pair(look)} of={JSON.stringify(look)} />;
