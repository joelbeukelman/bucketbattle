import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useGame } from '../store';

/** Stops this canvas while the game is paused. Its clock stops too, so everything carries on from the same pose. */
export function Freeze() {
  const { internal, clock, gl, scene, camera, size, invalidate } = useThree();
  const paused = useGame((s) => s.paused);
  useEffect(() => {
    if (!paused) return;
    internal.active = false;
    return () => {
      internal.active = true;
      clock.oldTime = performance.now();
      invalidate();
    };
  }, [paused]);
  // Turning the phone clears the picture, and nothing else would draw it again.
  useEffect(() => {
    if (paused) gl.render(scene, camera);
  }, [size.width, size.height]);
  return null;
}
