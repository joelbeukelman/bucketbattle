import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';

/** Give up on a frame the graphics chip never reports as done (a lost context), in ms. */
const LOST = 250;

/**
 * Draws a frame only once the graphics chip has finished the one before. Left alone, a phone that can't keep up piles up frames, and the
 * page then stands still inside the browser's drawing calls. Taps wait in line behind that, and the drum sounds a tenth of a second late.
 * Goes in a `<Canvas frameloop="never">`: this is what turns it.
 */
export function Pace() {
  const { gl, advance, internal } = useThree();
  useEffect(() => {
    const ctx = gl.getContext() as WebGL2RenderingContext;
    let drawing: WebGLSync | null = null;
    let since = 0;
    let last = performance.now();
    let clock = 0;
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      // Held by the pause menu (see Freeze): time stands still too.
      if (!internal.active) return void (last = now);
      if (drawing) {
        if (ctx.getSyncParameter(drawing, ctx.SYNC_STATUS) !== ctx.SIGNALED && now - since < LOST) return;
        ctx.deleteSync(drawing);
      }
      clock += (now - last) / 1000;
      last = since = now;
      advance(clock);
      drawing = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      ctx.flush();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      if (drawing) ctx.deleteSync(drawing);
    };
  }, [gl, advance, internal]);
  return null;
}
