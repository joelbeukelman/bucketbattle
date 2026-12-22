import type { OpenLot, PlacedProp, Rect, SolidKind, Tree } from './types';

const CURB = 0.15;
/** Lots wider than this hold several courts or parks side by side. */
const MODULE = 24;

/**
 * What stands on the open lots of the school district (REF-006): ball court, skate park, school yard.
 * The camera looks from the south-east (W5), so tall pieces go on the north and west edges,
 * and the middle stays open: it is somebody's stage.
 */
export function groundsFor(lot: OpenLot): { props: PlacedProp[]; trees: Tree[] } {
  const props: PlacedProp[] = [];
  const trees: Tree[] = [];
  const build = { court, skate, plaza: yard }[lot.feature as string];
  if (!build) return { props, trees };
  const n = lot.feature === 'plaza' ? 1 : Math.max(1, Math.round(lot.rect.w / MODULE));
  const w = lot.rect.w / n;
  for (let i = 0; i < n; i++) build({ x: lot.rect.x + i * w, z: lot.rect.z, w, d: lot.rect.d }, props, trees);
  return { props, trees };
}

type Span = [number, number, number];
const N = 0; // faces south, towards the camera
const E = Math.PI / 2;
const S = Math.PI;

function putter(r: Rect, out: PlacedProp[]) {
  return (kind: PlacedProp['kind'], x: number, z: number, facing = 0, span?: Span, v = 0) => void out.push({ kind, x: r.x + x, y: CURB, z: r.z + z, facing, v, span });
}

function court(r: Rect, out: PlacedProp[]) {
  const { w, d } = r;
  const put = putter(r, out);
  put('court-paint', w / 2, d / 2, N, [w, 0, d]);
  if (w < 14 || d < 16) return;
  put('hoop', w / 2, 1.7, N);
  put('hoop', w / 2, d - 1.7, S);
  put('mural', w / 2, 0.5, N, [w - 2, 3.3, 0.3], 0);
  if (w < 20) return;
  put('fence', 0.5, d / 2, E, [d - 2, 3.4, 0.12]);
  put('bleachers', 2.3, d / 2, E, [11, 1.6, 2.7]);
  put('bench', w - 1.6, d / 2 - 3, -E);
  put('bench', w - 1.6, d / 2 + 3, -E);
  put('trash-can', w - 1.4, d / 2 + 5.2);
}

function skate(r: Rect, out: PlacedProp[]) {
  const { w, d } = r;
  const put = putter(r, out);
  put('skate-paint', w / 2, d / 2, N, [w, 0, d]);
  if (w < 14 || d < 16) return;
  put('mural', w / 2, 0.5, N, [w - 2, 3.3, 0.3], 1);
  put('quarter-pipe', 2.7, d / 2 + 0.8, E, [d - 6, 2.1, 4.2]);
  if (w < 20) return;
  put('funbox', w - 5.2, 7.6, N, [3.6, 0.95, 7.4]);
  put('grind-rail', w / 2 - 1.2, d - 3.4, N, [5.5, 0.75, 0.3]);
  put('ledge', w - 4.4, d - 5.2, E, [5.5, 0.55, 1.3]);
  put('bench', w / 2 - 3.6, 1.5, N);
  put('trash-can', w / 2 - 1.9, 1.4);
}

function yard(r: Rect, out: PlacedProp[], trees: Tree[]) {
  const { w, d } = r;
  const put = putter(r, out);
  put('yard-paint', w / 2, d / 2, N, [w, 0, d]);
  if (w < 16 || d < 20) return;
  const tree = (x: number, z: number, scale: number) => {
    put('tree-box', x, z);
    trees.push({ x: r.x + x, z: r.z + z, scale });
  };
  put('clock-tower', w * 0.62, 5.2);
  put('bench', w * 0.62, 8.5, N);
  put('flagpole', w * 0.33, 4.2);
  tree(2.6, 2.6, 0.85);
  tree(w - 3, 3, 0.95);
  tree(2.8, d - 3, 0.9);
  put('picnic-table', w - 3.6, d - 7.6, E);
  put('picnic-table', w - 3.6, d - 3.6, E);
  put('bike-rack', w * 0.42, d - 1.7, N, [3.6, 0.9, 0.7]);
  // A low railing on the street sides, open at the path and at the south gate.
  const gate = 5;
  put('low-wall', w - 0.4, (d / 2 - gate / 2) / 2, E, [d / 2 - gate / 2, 1, 0.4]);
  put('low-wall', w - 0.4, d - (d / 2 - gate / 2) / 2, E, [d / 2 - gate / 2, 1, 0.4]);
  put('low-wall', (w - gate) / 4, d - 0.4, N, [(w - gate) / 2, 1, 0.4]);
  put('low-wall', w - (w - gate) / 4, d - 0.4, N, [(w - gate) / 2, 1, 0.4]);
}

/** Pieces whose footprint is their span. */
const SPAN_SOLID = new Set<PlacedProp['kind']>(['mural', 'fence', 'bleachers', 'quarter-pipe', 'funbox', 'grind-rail', 'ledge', 'low-wall', 'bike-rack'] satisfies SolidKind[]);

/** Half-size of a prop's footprint before it is turned, or undefined when you can walk through it. */
export const spanFootprint = (p: PlacedProp): [number, number] | undefined => (p.span && SPAN_SOLID.has(p.kind) ? [p.span[0] / 2, p.span[2] / 2] : undefined);
