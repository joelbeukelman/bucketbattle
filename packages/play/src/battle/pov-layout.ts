import * as THREE from 'three';
import type { Pad } from '@bb/battle';

/**
 * Where things sit on screen in first person (Figma "Battle, your turn · Tap the drums"). The 3D drums and the
 * tap areas over them both come from here, so what you see is what you hit on any screen shape.
 */
export interface PovLayout {
  /** Vertical field of view in degrees. */
  fov: number;
  /** Drumhead centre in screen units: -1 to 1, right and up. `x` is the high drum's; the low drum mirrors it. */
  x: number;
  y: number;
  /** Half the drumhead's width in the same units, and its height as a share of its width. */
  half: number;
  ratio: number;
}

export function povLayout(aspect: number): PovLayout {
  // 0 = the desktop frame, 1 = a phone held upright: rounder heads there, for a taller target.
  const upright = 1 - THREE.MathUtils.smoothstep(aspect, 0.6, 1.4);
  const mix = (wide: number, tall: number) => THREE.MathUtils.lerp(wide, tall, upright);
  // On very wide screens the height decides the size.
  const half = Math.min(0.4375, 0.7 / aspect);
  return { fov: mix(38, 46), x: mix(half + 0.1, 0.505), y: mix(-0.5, -0.44), half: mix(half, 0.47), ratio: mix(0.45, 0.8) };
}

/** A tap area in % of the screen: the drumhead and the shell below it, a bit wider than drawn. */
export function tapArea(l: PovLayout, pad: Pad, aspect: number) {
  const x = pad === 'low' ? -l.x : l.x;
  const wide = l.half * 1.1;
  const left = Math.max(pad === 'low' ? -1 : 0, x - wide);
  const right = Math.min(pad === 'low' ? 0 : 1, x + wide);
  const top = l.y + l.half * l.ratio * aspect * 1.08;
  const height = (top + 1) / 2;
  return {
    left: ((left + 1) / 2) * 100,
    width: ((right - left) / 2) * 100,
    top: (1 - height) * 100,
    height: height * 100,
    /** The head's centre within the area. */
    cx: ((x - left) / (right - left)) * 100,
    cy: ((top - l.y) / (top + 1)) * 100,
  };
}

/** How far out a stick may land, as a share of the drumhead's radius. */
const EDGE = 0.6;
/** Where on the drumhead a tap landed: right and towards you, -1 to 1. Taps on the rim or shell land at the edge. */
export function tapPoint(l: PovLayout, pad: Pad, px: number, py: number, width: number, height: number): [number, number] {
  const u = ((px / width) * 2 - 1 - (pad === 'low' ? -l.x : l.x)) / l.half;
  const v = (l.y - (1 - (py / height) * 2)) / (l.half * l.ratio * (width / height));
  const r = Math.hypot(u, v);
  const k = r > EDGE ? EDGE / r : 1;
  return [u * k, v * k];
}

/** Where the sticks hover between strokes, and where a key press lands. */
export const restPoint = (pad: Pad): [number, number] => [pad === 'low' ? -0.56 : 0.56, -0.04];
