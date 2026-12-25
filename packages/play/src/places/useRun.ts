import { useEffect, useRef } from 'react';
import { useGame } from '../store';

export interface Run {
  /** Seconds since it began. It stands still while the game is paused. */
  t: number;
  /** When a finger landed, by the stamp on its event, on this clock. */
  when: (stamp: number) => number;
  restart: (from?: number) => void;
}
/** A clock for a game that runs by itself, and something to do every frame of it. */
export function useRun(on: boolean, tick: (t: number, dt: number) => void): Run {
  const paused = useGame((s) => s.paused);
  const last = useRef(0);
  const run = useRef<Run>(null!);
  run.current ??= { t: 0, when: (stamp) => run.current.t + stamp - last.current, restart: (from = 0) => ((run.current.t = from), (last.current = performance.now() / 1000)) };
  const todo = useRef(tick);
  todo.current = tick;
  useEffect(() => {
    if (!on || paused) return;
    let frame = 0;
    last.current = performance.now() / 1000;
    const next = () => {
      frame = requestAnimationFrame(next);
      const now = performance.now() / 1000;
      const dt = now - last.current;
      last.current = now;
      run.current.t += dt;
      todo.current(run.current.t, dt);
    };
    next();
    return () => cancelAnimationFrame(frame);
  }, [on, paused]);
  // For the browser checks, which tap by this clock.
  useEffect(() => {
    const dev = window as unknown as { __bbRun?: Run };
    dev.__bbRun = run.current;
    return () => void delete dev.__bbRun;
  }, []);
  return run.current;
}
