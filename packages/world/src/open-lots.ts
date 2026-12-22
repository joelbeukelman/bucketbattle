import type { PropKind } from '@bb/schema';
import { groundsFor } from './grounds';
import { createRng, hashSeed } from './rng';
import type { OpenLot, PlacedProp, Tree } from './types';

/** Open lots sit on a thin coloured pad on top of the kerb. */
export const PAD = 0.04;
const Q = Math.PI / 2;

/** What stands on an open lot, by feature (REF-006). The school district's three live in `grounds.ts`. */
export function dressOpenLot(lot: OpenLot, curb: number): { props: PlacedProp[]; trees: Tree[] } {
  if (lot.feature === 'yard' || lot.feature === 'skate' || lot.feature === 'court') return groundsFor(lot);
  const { x, z, w, d } = lot.rect;
  const rng = createRng(hashSeed('open-lot', lot.seed));
  const props: PlacedProp[] = [];
  const trees: Tree[] = [];
  const put = (kind: PropKind, u: number, v: number, facing = 0, span?: [number, number, number], pick = rng.next()) =>
    props.push({ kind, x: x + u, y: curb + PAD, z: z + v, facing, v: pick, span });
  const [cu, cv] = [w / 2, d / 2];

  if (lot.feature === 'plaza') {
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
    at('garden-shed', 6, 6.5);
    // The stage: a deck where people play, a quilt behind it, both turned to the camera (W5).
    at('plank-deck', 14.7, 17.7, Q / 2, [6.6, 0, 5.4]);
    at('quilt-stage', 12.5, 15.5, Q / 2);
    at('garden-arch', 15, 23.5, 0, [3.6, 0, 0]);
    at('coop', 4, 16.4, 0.35);
    at('rail-planter', 13.6, 8, 0, [5, 0, 0]);
    at('wheelbarrow', 20.7, 19.4, 0.7);
    for (const [u, v, a, b] of [[6.5, 19.4, 10, 6.5], [6, 11.6, 9, 2], [19.8, 15.4, 3, 3], [28, 10.2, 18, 1.2], [31, 18.4, 18, 1.4], [43.5, 18.5, 6.5, 8], [38.5, 7, 2, 7]] as const) at('meadow', u, v, 0, [a * sx, 0, b * sz]);
    at('picnic-table', 42.6, 17.2);
    at('sunflowers', 24, 1.5, 0, [20 * sx, 0, 0]);
    at('scarecrow', 21, 8.9, 0.5);
    at('greenhouse', 41.5, 5.5);
    const crops = [0.1, 0.3, 0.5, 0.7, 0.9];
    let n = 0;
    for (const v of [4.6, 7.8]) for (const u of [14.5, 27.5, 34]) if (u > 20 || v < 6) at('raised-bed', u, v, 0, [4.6 * sx, 0, 0], crops[n++ % 5]);
    at('raised-bed', 21, 4.6, 0, [4.6 * sx, 0, 0], 0.5);
    for (const v of [16.4, 20.4]) for (const u of [24.5, 31, 37.5]) at('raised-bed', u, v, 0, [4.6 * sx, 0, 0], crops[n++ % 5]);
    at('bench', 41.5, 9.4);
    at('flower-bed', 43.5, 21, 0, [3, 0, 0], 0.4);
    for (const [u, v, s, autumn] of [[11, 2, 1, true], [45.4, 9.4, 0.9, false], [2.4, 22, 0.8, false], [45.8, 21.8, 0.9, true], [37.8, 9.8, 0.7, false]] as const) trees.push({ x: x + u * sx, z: z + v * sz, scale: s, autumn });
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
