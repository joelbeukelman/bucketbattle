import type { PropKind } from '@bb/schema';
import { createRng, hashSeed } from './rng';
import type { OpenLot, PlacedProp, Tree } from './types';

/** Open lots sit on a thin coloured pad on top of the kerb. */
export const PAD = 0.04;
const Q = Math.PI / 2;

/**
 * What stands on an open lot, by feature (REF-006: clock tower by the school, ramps with red coping, painted walls
 * around the court). Tall things go on the far sides (-x, -z) because the camera never turns (W5);
 * the sides facing it stay open as gates.
 */
export function dressOpenLot(lot: OpenLot, curb: number): { props: PlacedProp[]; trees: Tree[] } {
  const { x, z, w, d } = lot.rect;
  const rng = createRng(hashSeed('open-lot', lot.seed));
  const props: PlacedProp[] = [];
  const trees: Tree[] = [];
  const put = (kind: PropKind, u: number, v: number, facing = 0, span?: [number, number, number], pick = rng.next()) =>
    props.push({ kind, x: x + u, y: curb + PAD, z: z + v, facing, v: pick, span });
  /** Fence or wall between two points on the lot, running along x or z. */
  const run = (kind: 'fence' | 'mural-wall', u0: number, v0: number, u1: number, v1: number, pick?: number) =>
    put(kind, (u0 + u1) / 2, (v0 + v1) / 2, v0 === v1 ? 0 : Q, [Math.abs(u1 - u0) + Math.abs(v1 - v0), 0, 0], pick);
  const [cu, cv] = [w / 2, d / 2];

  if (lot.feature === 'yard') {
    run('mural-wall', w * 0.3, 0.6, w * 0.78, 0.6, 0);
    run('fence', 0.4, 0.6, w * 0.3 - 0.3, 0.6);
    run('fence', w * 0.78 + 0.3, 0.6, w - 0.4, 0.6);
    run('fence', w - 0.4, 0.6, w - 0.4, d * 0.34);
    run('fence', w - 0.4, d * 0.68, w - 0.4, d - 0.4);
    run('fence', w * 0.76, d - 0.4, w - 0.4, d - 0.4);
    put('clock-tower', w * 0.72, d * 0.46);
    for (const [u, v, f] of [[0.72, 0.6, 0], [0.86, 0.46, Q], [0.72, 0.32, Math.PI]] as const) put('planter', w * u, d * v, f);
    put('bench', w * 0.86, d * 0.6, Math.PI / 4);
    put('staff-mural', cu, cv);
    put('four-square', w * 0.42, d * 0.2);
    put('hopscotch', w * 0.8, d * 0.8, Q);
    put('flagpole', 1.6, d * 0.84);
    put('bike-rack', w * 0.17, d * 0.9);
    put('backpacks', 1.6, d * 0.34, 0.5);
    put('basketball', w * 0.5, d * 0.27);
    put('trash-can', w * 0.7, d - 0.9);
    trees.push({ x: x + w * 0.92, z: z + d * 0.14, scale: 0.95 }, { x: x + 1.8, z: z + d * 0.12, scale: 0.8 });
  } else if (lot.feature === 'skate') {
    const long = Math.min(d - 7, 15);
    run('mural-wall', 0.5, 0.6, w - 0.5, 0.6, 0.4);
    put('quarter-pipe', 2.1, d * 0.52, Q, [long, 0, 0], 0.2);
    put('quarter-pipe', w * 0.6, 2.7, 0, [w * 0.5, 0, 0], 0.7);
    put('ground-sunburst', cu, d * 0.54);
    put('funbox', w * 0.74, d * 0.44, Q);
    put('grind-rail', w * 0.38, d * 0.86);
    put('ledge', w * 0.8, d * 0.86);
    put('skateboard', w * 0.62, d * 0.72, 0.6);
    put('skateboard', w * 0.3, d * 0.3, 2.2);
    put('trash-can', w - 1.2, d - 1);
  } else if (lot.feature === 'court') {
    const len = Math.min(w - 3, 22);
    const deep = Math.min(d - 8, 13.5);
    run('mural-wall', 0.5, 0.6, w - 0.5, 0.6, 0.8);
    run('fence', 0.4, 0.8, 0.4, d * 0.3);
    run('fence', 0.4, d * 0.72, 0.4, d - 0.6);
    run('fence', w - 0.4, 0.8, w - 0.4, d * 0.32);
    run('fence', w - 0.4, d * 0.7, w - 0.4, d - 0.6);
    put('court-lines', cu, d * 0.52, 0, [len, 0, deep]);
    put('hoop', cu - len / 2 + 0.2, d * 0.52, Q);
    put('hoop', cu + len / 2 - 0.2, d * 0.52, -Q);
    put('bleachers', cu, 2.3, 0, [Math.min(w * 0.45, 11), 0, 0]);
    put('bench', w * 0.22, d - 1.4, Math.PI);
    put('bench', w * 0.78, d - 1.4, Math.PI);
    put('basketball', w * 0.68, d * 0.4);
    put('basketball', w * 0.26, d * 0.74);
    put('backpacks', w * 0.8, 3.2, -0.4);
  } else if (lot.feature === 'plaza') {
    put('clock-tower', cu, cv);
    for (const [du, dv, f] of [[0, 3.6, 0], [0, -3.6, Math.PI], [3.6, 0, Q], [-3.6, 0, -Q]] as const) put('bench', cu + du, cv + dv, f);
    for (const [du, dv] of [[3.4, 3.4], [-3.4, 3.4], [3.4, -3.4], [-3.4, -3.4]] as const) put('planter', cu + du, cv + dv);
  }
  return { props, trees };
}
