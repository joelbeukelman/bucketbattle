import type { LandmarkKind, PropKind } from '@bb/schema';
import { createRng, hashSeed } from './rng';
import type { BlockLayout, BuildingLot, FacadePiece, FacadeTone, PlacedProp, Rect, StreetLayout } from './types';

const CURB = 0.15;
const STORY = 3.2;

/** Landmarks with a modelled front, and what its windows and door are called in `PropKind`. */
const FRONTS: Partial<Record<LandmarkKind, 'music' | 'vinyl' | 'deli' | 'wash' | 'cuts' | 'shoe' | 'soup' | 'white' | 'game' | 'rag' | 'ink' | 'tube' | 'show'>> = {
  'music-store': 'music',
  'vinyl-shop': 'vinyl',
  'corner-store': 'deli',
  laundromat: 'wash',
  barbershop: 'cuts',
  'shoe-repair': 'shoe',
  'soup-window': 'soup',
  showroom: 'white',
  arcade: 'game',
  'thrift-shop': 'rag',
  'print-shop': 'ink',
  'neon-shop': 'tube',
  theater: 'show',
};
/** Is this a shop you can tell from the street? */
export const isShop = (kind?: LandmarkKind) => !!kind && kind in FRONTS;

/**
 * Facade detail as plain boxes (W6: shape, not texture). Only the +x and +z walls get
 * windows and shopfronts: the city view never turns (W5), so it never sees the other two (`backsFor`).
 * Rim and trim go all the way round because the camera looks down on them (W10).
 */
export function facadesFor(block: BlockLayout): FacadePiece[] {
  const buildings = block.lots.filter((l): l is BuildingLot => l.kind === 'building');
  return buildings.flatMap((b) => facade(b, buildings.filter((o) => o !== b)));
}

/** The -x and -z walls, which only show from the street. Same kit, their own random numbers, no modelled shop displays. */
export function backsFor(block: BlockLayout): FacadePiece[] {
  const buildings = block.lots.filter((l): l is BuildingLot => l.kind === 'building');
  return buildings.flatMap((b) => facade(b, buildings.filter((o) => o !== b), true));
}

/** What stands in or on the shop windows that ask for more than boxes: one prop per bay, flush with the glass. */
export function shopDisplays(facades: readonly FacadePiece[]): PlacedProp[] {
  return facades.flatMap((f) => {
    if (!f.display) return [];
    const east = f.d > f.w;
    return { ...f.display, x: east ? f.x + f.w / 2 : f.x, y: f.y, z: east ? f.z : f.z + f.d / 2, facing: east ? Math.PI / 2 : 0, span: [east ? f.d : f.w, 0, 0] as [number, number, number] };
  });
}

type Face = 'x' | 'z';

function facade(b: BuildingLot, others: BuildingLot[], back = false): FacadePiece[] {
  const rng = createRng(hashSeed(back ? 'facade-back' : 'facade', b.seed));
  const out: FacadePiece[] = [];
  const x0 = b.rect.x + 0.3;
  const z0 = b.rect.z + 0.3;
  const x1 = b.rect.x + b.rect.w - 0.3;
  const z1 = b.rect.z + b.rect.d - 0.3;
  const top = CURB + b.height;
  const v = b.tint;

  // Parapet and cornice.
  const ph = 0.55;
  const t = 0.35;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const rim = (y: number, h: number, pad: number, tone: FacadeTone) => {
    const w = x1 - x0 + pad * 2;
    const d = z1 - z0 + pad * 2;
    out.push({ tone, v, x: cx, y, z: z0 - pad + t / 2, w, h, d: t }, { tone, v, x: cx, y, z: z1 + pad - t / 2, w, h, d: t });
    out.push({ tone, v, x: x0 - pad + t / 2, y, z: cz, w: t, h, d: d - t * 2 }, { tone, v, x: x1 + pad - t / 2, y, z: cz, w: t, h, d: d - t * 2 });
  };
  if (!back) {
    rim(top, ph, 0, 'wall');
    rim(top + ph - 0.12, 0.2, 0.16, 'trim');
  }
  /** Metres out from the wall being dressed. */
  const outX = (p: number) => (back ? x0 - p : x1 + p);
  const outZ = (p: number) => (back ? z0 - p : z1 + p);

  /** A box on a wall: u = distance along it, p = how far it sticks out. */
  const on = (face: Face, tone: FacadeTone, u: number, y: number, uw: number, h: number, p: number, vv = v) => {
    const depth = p + 0.1;
    const off = p / 2 - 0.05;
    out.push(face === 'z' ? { tone, v: vv, x: x0 + u, y, z: outZ(off), w: uw, h, d: depth } : { tone, v: vv, x: outX(off), y, z: z0 + u, w: depth, h, d: uw });
  };
  /** Is this spot on the wall pressed against a neighbour? */
  const hidden = (face: Face, u: number, y: number) => {
    const px = face === 'z' ? x0 + u : outX(1);
    const pz = face === 'z' ? outZ(1) : z0 + u;
    return others.some((o) => px > o.rect.x && px < o.rect.x + o.rect.w && pz > o.rect.z && pz < o.rect.z + o.rect.d && y < CURB + o.height + 0.4);
  };

  const shop = b.theme === 'shops' || isShop(b.landmark);
  const tower = b.theme === 'towers';
  for (const face of ['z', 'x'] as const) {
    const len = face === 'z' ? x1 - x0 : z1 - z0;
    const groundHidden = hidden(face, len / 2, CURB + 1);
    if (!groundHidden) {
      // Shallower than a shopfront's door and frames: battles look at it from up close, where equal depths flicker.
      on(face, 'base', len / 2, CURB, len, 0.45, shop ? 0.06 : 0.08);
      if (shop) shopfront(face, len);
      else entrance(face, len);
    }
    if (!hidden(face, len / 2, CURB + STORY)) on(face, 'trim', len / 2, CURB + STORY - 0.1, len + 0.2, 0.22, 0.12);

    for (let s = 1; s < b.stories; s++) {
      const y = CURB + s * STORY;
      if (tower) {
        if (!hidden(face, len / 2, y + 1)) on(face, rng.chance(0.18) ? 'lit' : 'glass', len / 2, y + 0.7, len - 1.2, 1.9, 0.06, rng.next());
        continue;
      }
      const wide = b.theme === 'school' ? 2 : 1.25;
      const n = Math.max(1, Math.floor((len - 1) / (wide + 1.35)));
      const gap = len / n;
      for (let i = 0; i < n; i++) {
        const u = gap * (i + 0.5);
        if (hidden(face, u, y + 1)) continue;
        on(face, 'frame', u, y + 0.78, wide + 0.26, 1.72, 0.05);
        on(face, rng.chance(0.24) ? 'lit' : 'glass', u, y + 0.9, wide, 1.5, 0.08, rng.next());
        on(face, 'frame', u, y + 1.58, wide, 0.09, 0.11);
        on(face, 'trim', u, y + 0.66, wide + 0.45, 0.14, 0.24);
        const extra = rng.next();
        if (extra < 0.12) on(face, 'metal', u, y + 0.82, 0.75, 0.5, 0.45);
        else if (extra < 0.24) {
          on(face, 'planter', u, y + 0.8, wide + 0.1, 0.24, 0.34);
          on(face, 'leaf', u, y + 1.02, wide - 0.1, 0.2, 0.3, rng.next());
        }
      }
    }
    // NYC fire escape on one walk-up face.
    if (!tower && !b.landmark && b.stories >= 3 && len > 8 && !hidden(face, len * 0.3, CURB + STORY) && rng.chance(0.55)) {
      const u = len * 0.3;
      for (let s = 1; s < b.stories; s++) {
        const y = CURB + s * STORY + 0.45;
        on(face, 'iron', u, y, 3, 0.08, 1);
        for (let k = 0; k < 7; k++) railPost(face, u - 1.45 + k * 0.483, y);
        rail(face, u, y + 0.85, 3);
        if (s < b.stories - 1) for (let k = 0; k < 7; k++) stair(face, u - 1 + k * 0.33, y + 0.35 + k * 0.42);
      }
    }
  }
  return out;

  function rail(face: Face, u: number, y: number, uw: number) {
    out.push(face === 'z' ? { tone: 'iron', v, x: x0 + u, y, z: outZ(0.97), w: uw, h: 0.06, d: 0.06 } : { tone: 'iron', v, x: outX(0.97), y, z: z0 + u, w: 0.06, h: 0.06, d: uw });
  }
  function railPost(face: Face, u: number, y: number) {
    out.push(face === 'z' ? { tone: 'iron', v, x: x0 + u, y, z: outZ(0.97), w: 0.05, h: 0.88, d: 0.05 } : { tone: 'iron', v, x: outX(0.97), y, z: z0 + u, w: 0.05, h: 0.88, d: 0.05 });
  }
  function stair(face: Face, u: number, y: number) {
    out.push(face === 'z' ? { tone: 'iron', v, x: x0 + u, y, z: outZ(0.5), w: 0.34, h: 0.07, d: 0.5 } : { tone: 'iron', v, x: outX(0.5), y, z: z0 + u, w: 0.5, h: 0.07, d: 0.34 });
  }
  function shopfront(face: Face, len: number) {
    const color = rng.next();
    const n = Math.max(1, Math.floor((len - 0.6) / 2.9));
    const gap = len / n;
    const modelled = back ? null : (FRONTS[b.landmark!] ?? null);
    const any = rng.int(0, n - 1);
    // The record shop's door is at the far end: the corner is where people play, so a window goes there.
    // Side stops have theirs at that end too, and only windows down the side.
    const plain = !!modelled && modelled !== 'vinyl' && modelled !== 'music';
    const door = modelled === 'vinyl' ? n - 1 : plain ? (face === 'z' ? n - 1 : -1) : any;
    for (let i = 0; i < n; i++) {
      const u = gap * (i + 0.5);
      const w = gap - 0.55;
      if (i === door) {
        on(face, 'sign', u, CURB, 1.5, 2.35, 0.08, color);
        on(face, 'shopglass', u, CURB + 0.35, 1, 1.75, 0.12, rng.next());
        if (modelled) out[out.length - 1]!.display = { kind: `${modelled}-door`, v: 0 };
      } else {
        on(face, 'frame', u, CURB + 0.42, w + 0.2, 1.95, 0.08);
        on(face, 'shopglass', u, CURB + 0.52, w, 1.75, 0.11, rng.next());
        // Down the side only the window by the corner is modelled: level 2 has no room in its budget for more.
        if (modelled && !(plain && face === 'x' && i < n - 1)) {
          // Neighbouring windows never show the same things (W3).
          out[out.length - 1]!.display = { kind: `${modelled}-window`, v: i % 2 ? 0.75 : 0.25 };
          // The record shop still draws the plain display's random numbers, so its lit windows upstairs stay put.
          if (modelled === 'vinyl') {
            rng.next();
            for (let k = 0; k < 4; k++) if (rng.chance(0.8)) for (let draw = 0; draw < 2; draw++) rng.next();
          }
          continue;
        }
        // Window display: a low shelf with a few things standing on it, dark against the light.
        on(face, 'door', u, CURB + 0.52, w, 0.16, 0.13, rng.next());
        for (let k = 0; k < 4; k++) if (rng.chance(0.8)) on(face, 'awning', u + (k - 1.5) * (w / 4.4), CURB + 0.68, w / 6, rng.range(0.25, 0.6), 0.13, rng.next());
      }
    }
    on(face, 'sign', len / 2, CURB + 2.42, len - 0.3, 0.62, 0.16, color);
    // Striped awning over most of the front, sloped in three steps so it stays a box kit.
    // Not the Constant's: nothing there is striped (W9).
    if (b.landmark !== 'showroom' && (b.landmark || rng.chance(0.75))) {
      const span = len - 0.8;
      const stripes = Math.max(4, Math.round(span / (plain ? 0.85 : 0.55)));
      const sw = span / stripes;
      for (let i = 0; i < stripes; i++) {
        const u = 0.4 + sw * (i + 0.5);
        const tone: FacadeTone = i % 2 ? 'awning2' : 'awning';
        on(face, tone, u, CURB + 2.36, sw, 0.1, 0.55, color);
        on(face, tone, u, CURB + 2.24, sw, 0.14, 0.95, color);
        on(face, tone, u, CURB + 2.02, sw, 0.26, 1.2, color);
      }
    }
  }
  function entrance(face: Face, len: number) {
    const u = len * (b.landmark === 'school' ? 0.5 : rng.range(0.55, 0.75));
    const big = b.landmark === 'school' ? 2 : 1;
    if (face === 'z' || b.landmark === 'school') {
      on(face, 'trim', u, CURB, 1.5 * big, 2.7, 0.14);
      on(face, 'door', u, CURB + 0.3, 1.05 * big, 2.05, 0.2, rng.next());
      for (let s = 0; s < 3; s++) on(face, 'base', u, CURB, 1.7 * big, 0.36 - s * 0.12, 0.5 + s * 0.38);
    }
    const n = Math.floor((len - 1) / 2.6);
    const gap = len / Math.max(1, n);
    for (let i = 0; i < n; i++) {
      const w = gap * (i + 0.5);
      if (face === 'z' && Math.abs(w - u) < 1.6 * big) continue;
      on(face, 'frame', w, CURB + 0.88, 1.5, 1.6, 0.05);
      on(face, rng.chance(0.3) ? 'lit' : 'glass', w, CURB + 1, 1.25, 1.36, 0.08, rng.next());
      on(face, 'trim', w, CURB + 0.76, 1.7, 0.14, 0.24);
    }
  }
}

/** Lamps, signals, bins, hydrants and parked cars, derived from the grid (W12) and seeded per block. */
export function streetPropsFor(block: BlockLayout, streets: StreetLayout[], keepClear: [number, number, number?][]): PlacedProp[] {
  const rng = createRng(hashSeed('street-props', block.def.seed));
  const { x, z, w, d } = block.outer;
  const out: PlacedProp[] = [];
  const put = (kind: PropKind, px: number, pz: number, facing: number) => {
    if (keepClear.some(([kx, kz, r = 4.5]) => Math.hypot(kx - px, kz - pz) < r)) return;
    out.push({ kind, x: px, y: CURB, z: pz, facing, v: rng.next() });
  };
  const inset = 0.55;
  // One signal per approach: on the far-right corner of each block.
  put('signal', x + w - 1.3, z + d - 1.3, Math.PI / 4);
  put('signal', x + 1.3, z + 1.3, (Math.PI * 5) / 4);
  for (const [side, pz] of [[0, z + d - inset], [Math.PI, z + inset]] as const) {
    for (let px = x + 9; px < x + w - 6; px += 15) put('lamp', px, pz, side);
    for (const kind of ['hydrant', 'trash-can', 'newspaper-box', 'planter', 'planter', 'bench'] as const)
      if (rng.chance(0.6)) put(kind, x + rng.range(5, w - 5), kind === 'bench' ? pz - Math.cos(side) * 0.3 : pz, side);
  }
  // Parked cars hug the kerb on the row streets, clear of crosswalks.
  const rowStreets = streets.filter((s) => s.axis === 'row');
  for (const [dir, pz] of [[Math.PI / 2, z + d + 1.15], [-Math.PI / 2, z - 1.15]] as const) {
    if (!rowStreets.some((s) => pz > s.rect.z && pz < s.rect.z + s.rect.d)) continue;
    for (let px = x + 8; px < x + w - 7; px += 5.6) if (rng.chance(0.38)) put('car', px + rng.range(-0.3, 0.3), pz, dir);
  }
  for (let i = 0; i < 3; i++) out.push({ kind: 'manhole', x: x + rng.range(4, w - 4), y: CURB, z: z + d + rng.range(3, 7), facing: rng.range(0, 3), v: 0 });
  for (const p of out) if (p.kind === 'car') p.y = 0;
  return out;
}

/** Footprint half-sizes for things you bump into; everything else is walk-through. */
export const PROP_SOLID: Partial<Record<PropKind, [number, number]>> = {
  car: [0.95, 2.1],
  lamp: [0.12, 0.12],
  signal: [0.12, 0.12],
  hydrant: [0.22, 0.22],
  'trash-can': [0.35, 0.35],
  'newspaper-box': [0.3, 0.3],
  planter: [0.7, 0.35],
  bench: [0.9, 0.3],
  'record-crate': [0.47, 0.4],
  'sandwich-board': [0.47, 0.4],
  'clock-tower': [1.7, 1.7],
  flagpole: [0.35, 0.35],
  hoop: [0.3, 0.3],
  'tree-box': [1.2, 1.2],
  'school-bus': [1.3, 4.7],
  'garden-shed': [2.2, 2.4],
  greenhouse: [2.9, 1.8],
  coop: [1.3, 0.9],
  wheelbarrow: [0.7, 1.2],
  // Stands at 45°: only its middle blocks, so you can slip past either end.
  'quilt-stage': [0.9, 0.9],
  scarecrow: [0.4, 0.4],
  'hay-bales': [1.6, 1.3],
  'picnic-table': [1.4, 1.3],
  bandstand: [3.4, 3.4],
  'speaker-stack': [0.5, 0.4],
};
/** Things as long as their `span`: half-depth only. */
const SPAN_SOLID: Partial<Record<PropKind, number>> = { 'picket-fence': 0.1, 'raised-bed': 1, 'rail-planter': 0.8 };
/** Things whose `span` is their whole size [w, h, d]. */
const BOX_SOLID = new Set<PropKind>(['mural', 'fence', 'bleachers', 'quarter-pipe', 'funbox', 'grind-rail', 'ledge', 'low-wall', 'bike-rack']);

/** Ground a prop blocks, or nothing if you can walk through it. Axis-aligned, so facings snap to 90°. */
export function solidFor(p: PlacedProp): Rect | undefined {
  if (p.kind === 'pond') {
    const r = (p.span?.[0] ?? 6) * 0.44;
    return { x: p.x - r, z: p.z - r, w: r * 2, d: r * 2 };
  }
  const deep = BOX_SOLID.has(p.kind) ? (p.span?.[2] ?? 1) / 2 : SPAN_SOLID[p.kind];
  const half = deep !== undefined ? ([(p.span?.[0] ?? 6) / 2, deep] as const) : PROP_SOLID[p.kind];
  if (!half) return;
  const [hw, hd] = Math.abs(Math.sin(p.facing)) > 0.7 ? [half[1], half[0]] : half;
  return { x: p.x - hw, z: p.z - hd, w: hw * 2, d: hd * 2 };
}
