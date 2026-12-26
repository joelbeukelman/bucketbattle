import * as THREE from 'three';

/**
 * The parts every street person is made of, shared by the simple bodies (people.ts) and the full ones (folk.ts, ADR-0018): which colour
 * a vertex takes, which limb it swings with, and everything carried and worn.
 */
export const SKIN = 0;
export const TOP = 1;
export const LEGS = 2;
export const HAIR = 3;
export const SHOES = 4;
export const EYES = 5;
/** Something held, pushed or worn: in the person's own `thing` colour (extras, ADR-0017). */
export const THING = 6;
/** Which part a vertex swings with. */
export const LIMB = { none: 0, armL: 1, armR: 2, legL: 3, legR: 4 };
export const STYLES = 4;
/** What a person can have in hand or in front of them; one at a time. 0 is nothing. */
export const ITEMS = { none: 0, phone: 1, cup: 2, bag: 3, ball: 4, book: 5, cane: 6, balloon: 7, skateboard: 8, stroller: 9 } as const;
export type Item = keyof typeof ITEMS;
/** How high a skateboard lifts its rider, in their own metres. */
export const BOARD = 0.13;
/** Things worn, as bits: any number at once. */
export const WEARS = { backpack: 1, glasses: 2, headband: 4 } as const;

/** Box standing on `y`, its top `taper` times as wide. Undersides are never seen. */
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, taper = 1) => {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper);
  const idx = Array.from(g.index!.array);
  g.setIndex([...idx.slice(0, 18), ...idx.slice(24)]);
  g.clearGroups();
  return g.translate(x, y + h / 2, z);
};
/** Rings of `seg` corners, each [height, half width, half depth, forward]: the same lofted look as the cast. */
export const loft = (rings: [number, number, number, number?][], seg: number, x = 0, turn = Math.PI / seg) => {
  const at = ([y, w, d, z = 0]: [number, number, number, number?], i: number) => {
    const t = turn + (i / seg) * Math.PI * 2;
    return [x + Math.sin(t) * w, y, z + Math.cos(t) * d];
  };
  const v: number[] = [];
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < seg; i++) {
      const [p, q, u, w] = [at(rings[r]!, i), at(rings[r]!, i + 1), at(rings[r + 1]!, i + 1), at(rings[r + 1]!, i)];
      v.push(...p, ...q, ...u, ...p, ...u, ...w);
    }
  const top = rings.at(-1)!;
  for (let i = 1; i + 1 < seg; i++) v.push(...at(top, 0), ...at(top, i), ...at(top, i + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
};

/** What a carried or worn thing goes with, so a body of other proportions can move it there (folk.ts). */
export type Anchor = 'hand' | 'board' | 'stroller' | 'back' | 'eyes' | 'band';
export type Add = (g: THREE.BufferGeometry, slot: number, limb?: number, style?: number, item?: number, wear?: number, anchor?: Anchor) => void;
/**
 * Everything a person can carry or wear (ADR-0017), drawn where the right hand is with the arm hanging down (x -0.28, y 0.6), so it
 * swings with that arm. A pushchair and a skateboard go with the body instead.
 */
export function things(add: Add, near: boolean) {
  const R = LIMB.armR;
  const seg = near ? 6 : 4;
  const hand = (g: THREE.BufferGeometry, item: number, slot = THING) => add(g, slot, R, 0, item, 0, 'hand');
  hand(box(0.06, 0.1, 0.014, -0.28, 0.53, 0.07), ITEMS.phone);
  hand(box(0.045, 0.08, 0.004, -0.28, 0.54, 0.079), ITEMS.phone, EYES);
  hand(loft([[0.52, 0.03, 0.03, 0.07], [0.63, 0.038, 0.038, 0.07]], seg, -0.29), ITEMS.cup);
  hand(box(0.2, 0.24, 0.1, -0.31, 0.28, 0.02, 0.92), ITEMS.bag);
  hand(box(0.012, 0.08, 0.012, -0.36, 0.52, 0.02), ITEMS.bag, EYES);
  hand(box(0.012, 0.08, 0.012, -0.26, 0.52, 0.02), ITEMS.bag, EYES);
  hand(new THREE.IcosahedronGeometry(0.11, near ? 1 : 0).translate(-0.3, 0.5, 0.13), ITEMS.ball);
  hand(box(0.15, 0.21, 0.035, -0.27, 0.5, 0.09), ITEMS.book);
  hand(box(0.025, 0.6, 0.025, -0.3, 0, 0.06), ITEMS.cane);
  hand(box(0.025, 0.025, 0.11, -0.3, 0.6, 0.03), ITEMS.cane);
  hand(box(0.006, 1.05, 0.006, -0.3, 0.6, 0.02), ITEMS.balloon, EYES);
  hand(new THREE.IcosahedronGeometry(0.17, near ? 1 : 0).scale(1, 1.18, 1).translate(-0.3, 1.82, 0.02), ITEMS.balloon);
  // Under the feet: deck and wheels.
  // Below the feet: whoever rides one is lifted by BOARD.
  add(box(0.22, 0.03, 0.78, 0, -0.08, 0.04), THING, LIMB.none, 0, ITEMS.skateboard, 0, 'board');
  for (const [x, z] of [[0.07, 0.3], [-0.07, 0.3], [0.07, -0.22], [-0.07, -0.22]]) add(box(0.04, 0.05, 0.05, x!, -BOARD, z!), EYES, LIMB.none, 0, ITEMS.skateboard, 0, 'board');
  // A pushchair ahead of them, its handle where both hands are with the arms held out.
  add(box(0.36, 0.3, 0.42, 0, 0.26, 0.86, 0.95), THING, LIMB.none, 0, ITEMS.stroller, 0, 'stroller');
  add(box(0.38, 0.26, 0.3, 0, 0.56, 0.95, 0.7), THING, LIMB.none, 0, ITEMS.stroller, 0, 'stroller');
  add(box(0.4, 0.03, 0.03, 0, 0.9, 0.48), EYES, LIMB.none, 0, ITEMS.stroller, 0, 'stroller');
  for (const x of [0.17, -0.17]) {
    // From the handle down to the back of the seat.
    add(box(0.025, 0.56, 0.025, 0, -0.28, 0).rotateX(-0.42).translate(x, 0.65, 0.6), EYES, LIMB.none, 0, ITEMS.stroller, 0, 'stroller');
    for (const z of [0.68, 1.04]) add(box(0.04, 0.14, 0.14, x, 0, z), EYES, LIMB.none, 0, ITEMS.stroller, 0, 'stroller');
  }
  // Worn.
  add(box(0.3, 0.34, 0.14, 0, 0.76, -0.21, 0.9), THING, LIMB.none, 0, 0, WEARS.backpack, 'back');
  add(box(0.3, 0.035, 0.02, 0, 1.4, 0.215), EYES, LIMB.none, 0, 0, WEARS.glasses, 'eyes');
  add(loft([[1.45, 0.218, 0.208, -0.005], [1.5, 0.216, 0.206, -0.008]], seg + 2), THING, LIMB.none, 0, 0, WEARS.headband, 'band');
}

