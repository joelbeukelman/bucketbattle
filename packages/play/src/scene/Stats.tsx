import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { pinned, stepDown, useQuality } from '../quality';

declare global {
  interface Window {
    __bbStats?: { calls: number; triangles: number; geometries: number; textures: number; fps: number; tier: string };
  }
}

/** The last whole frame's triangles, shadow pass included, for anything that adds detail where there is room (ADR-0021). 0 until Stats runs. */
export const frameStats = { triangles: 0 };

/**
 * Whole-frame renderer stats for the visual-review skill (checks against ARCHITECTURE §7), counting
 * shadow and post passes. With `adapt`, also steps quality down when the device can't keep up (F6).
 */
export function Stats({ adapt = false }: { adapt?: boolean }) {
  const gl = useThree((s) => s.gl);
  const acc = useRef({ frames: 0, time: 0, slow: 0, warm: 0 });
  useEffect(() => {
    gl.info.autoReset = false;
    return () => void (gl.info.autoReset = true);
  }, [gl]);
  useFrame((_, dt) => {
    const a = acc.current;
    const { render, memory } = gl.info;
    frameStats.triangles = render.triangles;
    a.frames++;
    a.time += dt;
    if (a.time >= 1) {
      const fps = a.frames / a.time;
      window.__bbStats = {
        calls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
        fps: Math.round(fps),
        tier: useQuality.getState().tier,
      };
      a.frames = 0;
      a.time = 0;
      // Ignore start-up (shader compiles) and background tabs, then react to 3 slow seconds in a row.
      if (adapt && ++a.warm > 4 && !pinned && !document.hidden) {
        a.slow = fps < 27 ? a.slow + 1 : 0;
        if (a.slow >= 3) {
          a.slow = 0;
          stepDown();
        }
      }
    }
    gl.info.reset();
  }, -100);
  return null;
}
