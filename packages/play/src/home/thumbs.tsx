import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import type { CharacterDef } from '@bb/schema';
import { applyPose, buildCharacter } from '@bb/characters';
import { crop, type Area } from './crop';

type Draw = (canvas: HTMLCanvasElement, def: CharacterDef, area: Area) => void;
/** Pictures of the player's own character trying things on, drawn one per frame so the stage never stutters. */
class Studio {
  private gl: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
  private jobs = new Map<HTMLCanvasElement, { def: CharacterDef; area: Area }>();
  private raf = 0;

  constructor() {
    const sun = new THREE.DirectionalLight('#fff3e0', 2.6);
    sun.position.set(1.5, 2.5, 4);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b39a86', 2), sun);
  }

  draw: Draw = (canvas, def, area) => {
    // The newest wish for a picture wins.
    this.jobs.set(canvas, { def, area });
    if (!this.raf) this.raf = requestAnimationFrame(this.next);
  };
  drop = (canvas: HTMLCanvasElement) => void this.jobs.delete(canvas);

  private next = () => {
    this.raf = 0;
    const job = this.jobs.entries().next().value;
    if (!job) return;
    const [canvas, { def, area }] = job;
    this.jobs.delete(canvas);
    if (!this.gl) {
      this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      this.gl.toneMapping = THREE.NeutralToneMapping;
    }
    const { width, height } = canvas;
    this.gl.setSize(width, height, false);
    const built = buildCharacter(def, 'hero', 'idle');
    applyPose(built.rig, 'idle', 0);
    built.root.rotation.y = area === 'feet' || area === 'legs' ? 0.5 : 0.3;
    this.scene.add(built.root);
    const c = crop(def, area);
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
    this.scene.remove(built.root);
    built.dispose();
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

export function Thumb({ def, area, wide = 1 }: { def: CharacterDef; area: Area; /** Width against height. */ wide?: number }) {
  const studio = useContext(Ctx)!;
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(def);
  useEffect(() => {
    const canvas = ref.current!;
    // Wait for the colour or slider to settle.
    const t = setTimeout(() => studio.draw(canvas, def, area), 60);
    return () => {
      clearTimeout(t);
      studio.drop(canvas);
    };
  }, [key, area]);
  return <canvas ref={ref} width={Math.round(176 * wide)} height={176} style={{ aspectRatio: wide }} aria-hidden="true" />;
}
