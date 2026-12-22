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
  } else if (lot.feature === 'garden') garden();
  else park();
  return { props, trees };

  /** Community garden: crop beds, a hand-built shed, a greenhouse, picket fence with gates on every side. */
  function garden() {
    const [sx, sz] = [w / 48, d / 24];
    const at = (kind: PropKind, u: number, v: number, facing = 0, span?: [number, number, number], pick?: number) => put(kind, u * sx, v * sz, facing, span, pick);
    const picket = (u0: number, v0: number, u1: number, v1: number) =>
      at('picket-fence', (u0 + u1) / 2, (v0 + v1) / 2, v0 === v1 ? 0 : Q, [(u1 - u0) * sx + (v1 - v0) * sz, 0, 0]);
    picket(0.4, 0.5, 47.6, 0.5);
    picket(0.4, 0.5, 0.4, 9.5);
    picket(0.4, 14.5, 0.4, 23.5);
    picket(47.6, 0.5, 47.6, 9.5);
    picket(47.6, 14.5, 47.6, 23.5);
    picket(0.4, 23.5, 11.5, 23.5);
    picket(18.5, 23.5, 47.6, 23.5);
    at('path', 24, 12, 0, [w - 0.6, 0, 2.6]);
    at('path', 15, 18, 0, [2.6, 0, d / 2]);
    at('path-circle', 15, 18, 0, [7, 0, 0]);
    at('garden-shed', 6, 6.5);
    at('hay-bales', 9.4, 14.8, 0.2);
    at('picnic-table', 5.6, 19.4);
    at('sunflowers', 24, 1.5, 0, [20 * sx, 0, 0]);
    at('scarecrow', 21, 8.9, 0.5);
    at('greenhouse', 41.5, 5.5);
    const crops = [0.1, 0.3, 0.5, 0.7, 0.9];
    let n = 0;
    for (const v of [4.6, 7.8]) for (const u of [14.5, 27.5, 34]) at('raised-bed', u, v, 0, [4.6 * sx, 0, 0], crops[n++ % 5]);
    at('raised-bed', 21, 4.6, 0, [4.6 * sx, 0, 0], 0.5);
    for (const v of [16.4, 20.4]) for (const u of [24.5, 31, 37.5]) at('raised-bed', u, v, 0, [4.6 * sx, 0, 0], crops[n++ % 5]);
    at('bench', 42.5, 17, Q);
    at('flower-bed', 43.5, 21, 0, [3, 0, 0], 0.4);
    for (const [u, v, s, autumn] of [[2.6, 2.4, 1, true], [45.4, 9.4, 0.9, false], [2.4, 22, 0.8, false], [45.8, 21.8, 0.9, true], [37.8, 9.8, 0.7, false]] as const) trees.push({ x: x + u * sx, z: z + v * sz, scale: s, autumn });
  }

  /** City park: bandstand on a sandy round, a fountain pond, lawns between paths, trees around the rim. */
  function park() {
    const [sx, sz] = [w / 48, d / 24];
    const at = (kind: PropKind, u: number, v: number, facing = 0, span?: [number, number, number], pick?: number) => put(kind, u * sx, v * sz, facing, span, pick);
    at('path', 24, 14.6, 0, [w, 0, 2.6]);
    at('path', 24, 12, 0, [2.6, 0, d]);
    at('path-circle', 21.5, 12, 0, [15, 0, 0]);
    at('bandstand', 18.5, 8.8);
    at('pond', 37.5, 7.4, 0, [9.5, 0, 0]);
    at('picnic-blanket', 10.5, 19.3, 0.3);
    at('picnic-blanket', 34.5, 20.4, -0.4);
    at('picnic-table', 6.4, 9.6, 0);
    for (const [u, v, f] of [[31, 11.8, 0], [42.5, 13, 0], [11.4, 12.6, 0], [28.6, 17, Math.PI]] as const) at('bench', u, v, f);
    for (const [u, v, r, c] of [[12.5, 5.2, 3.2, 0.1], [27.6, 6, 3, 0.5], [30, 17.6, 2.6, 0.8], [15.2, 18.8, 3, 0.4], [43.6, 17.4, 3, 0.1]] as const) at('flower-bed', u, v, 0, [r, 0, 0], c);
    for (const u of [6, 18, 31, 42]) at('bushes', u, 1.4, 0, [6, 0, 0]);
    for (const v of [5, 19.5]) at('bushes', 1.4, v, Q, [5, 0, 0]);
    for (const [u, v] of [[14, 14.6], [30.5, 15.9]] as const) at('lamp', u, v, 0);
    at('trash-can', 27.4, 11.4);
    // Tall trees on the far rim, lower and sparser towards the camera so they don't hide the stage.
    const rim: [number, number, number][] = [
      [3.4, 3, 1.25], [9, 2.6, 1.1], [13.4, 1.8, 1.2], [23.5, 2.4, 1.25], [29.5, 2.6, 1.1], [45, 2.6, 1.2], [2.6, 8.4, 1], [31.6, 6.6, 0.9],
      [3, 16.4, 0.95], [6.4, 21.6, 0.9], [45.6, 10.6, 1], [40.6, 18.6, 0.95], [45.4, 21.6, 1], [38, 21.8, 0.85],
    ];
    rim.forEach(([u, v, s], i) => trees.push({ x: x + u * sx + rng.range(-0.4, 0.4), z: z + v * sz + rng.range(-0.4, 0.4), scale: s, autumn: i % 4 === 1 }));
  }
}
